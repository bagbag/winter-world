import { TAU, makeRng, noise2, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { LAKE, heightAt, lakeDist } from '../../../world/layout.ts';
import type { LampSpot, V3 } from '../../model.ts';
import { LANE, island } from './ice.ts';
import { DRY, HUE, WARM, bulb, clod, line, model, pillow, sag, sheet, shoreAt, slab } from './kit.ts';
import { HOLE, HUT, PAVILION, RINK } from './plan.ts';

/*
 * Was dem Ufer folgt. Ursprung ist die Seemitte in Tischhöhe (LAKE.x, 0, LAKE.z), Höhen kommen aus dem Gelände.
 */
const ICE = LAKE.y;
const ground = (x: number, z: number): number => Math.max(ICE, heightAt(LAKE.x + x, LAKE.z + z));
const at = (a: number, m: number): readonly [number, number] => [Math.cos(a) * LAKE.rx * m, Math.sin(a) * LAKE.rz * m];
/** Winkel eines Tischpunkts, wie die Läufer ihn zählen */
const angle = (x: number, z: number): number => Math.atan2((z - LAKE.z) / LAKE.rz, (x - LAKE.x) / LAKE.rx);
const apart = (a: number, b: number): number => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);

/* --------------------------------------------------------- Schneewälle */
const ENTRY = angle(82.8, 21.5), KIDS = angle(RINK.x - 2, RINK.z), ANSGAR = angle(HOLE.x, HOLE.z);
/** 0 an den Durchgängen, sonst 1 */
const closed = (a: number): number => smooth(0.16, 0.25, apart(a, ENTRY)) * smooth(0.07, 0.14, apart(a, KIDS)) * smooth(0.13, 0.22, apart(a, ANSGAR));

function ridge(g: Geo, m: (a: number) => number, seed: number, h: number, w: number, gate: (a: number) => number, seg: number): void {
  // Unregelmäßig wie geschoben: grobe Haufen und feine Klumpen
  const bump = (a: number, f = 1): number => noise2(Math.cos(a) * 9 * f + seed, Math.sin(a) * 9 * f) * 1.3 + noise2(Math.cos(a) * 26 * f, Math.sin(a) * 26 * f + seed) * 0.7 - 1;
  sheet(g, seg, 5, (u, v) => {
    const a = u * TAU, k = gate(a), b = bump(a), hh = h * Math.max(0.22, 0.75 + 0.75 * b) * k, ww = w * (0.85 + 0.4 * bump(a, 0.7)) * (0.3 + 0.7 * k), t = v * Math.PI;
    const [x, z] = at(a, m(a) + 0.008 * b), n = Math.hypot(Math.cos(a) / LAKE.rx, Math.sin(a) / LAKE.rz), nx = Math.cos(a) / LAKE.rx / n, nz = Math.sin(a) / LAKE.rz / n;
    const o = -Math.cos(t) * ww * 0.5;
    return [x + nx * o, ICE - 0.03 + Math.max(0, Math.sin(t)) ** 0.8 * hh * (1 + 0.25 * (noise2(a * 60, v * 5 + seed) - 0.5)), z + nz * o];
  }, HUE.schnee, { snow: 1 });
}
function clods(g: Geo, m: (a: number) => number, seed: number, n: number, gate: (a: number) => number): void {
  const rng = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, s = rng.range(0.05, 0.13), [x, z] = at(a, m(a) + rng.range(-0.024, 0.028));
    if (gate(a) > 0.8) clod(g, x, ICE + s * 0.35, z, s, rng() * 3);
  }
}
const whole = (): number => 1, OUT = (): number => LANE.outer + 0.012, IN = (a: number): number => island(a) - 0.014;
/** Der Besen schiebt den Schnee an beide Ränder der Bahn. */
export const snowBanks = model({
  name: 'schneewaelle', area: { x0: -17.7, x1: 17.4, z0: -12.8, z1: 11.7, top: 1.3 },
  base: (g) => {
    ridge(g, OUT, 71, 0.32, 0.8, closed, 190);
    ridge(g, IN, 72, 0.24, 0.62, whole, 80);
    // In der Mitte landet, was der Besen nicht loswird
    for (const [x, z, k, r] of [[-0.9, -0.3, 1.3, 0.4], [0.5, 0.35, 1, 1.4], [1.7, -0.5, 0.7, 2.2]] as const) pillow(g, 2.3 * k, 0.42 * k, 1.5 * k, x, ICE - 0.06, z, { ry: r });
    // Haufen am Einstieg, höher als alle anderen
    for (const [x, z, k] of [[86.1, 22.5, 0.9], [79.4, 21.7, 0.8], [93.4, 29.6, 0.7]] as const) pillow(g, 1.7 * k, 0.62 * k, 1.1 * k, x - LAKE.x, ICE - 0.05, z - LAKE.z, { ry: k * 4 });
  },
  detail: (g) => {
    clods(g, OUT, 73, 260, closed);
    clods(g, IN, 74, 80, whole);
    // Schneeschieber, im Haufen vergessen
    g.at(86.1 - LAKE.x, ICE + 0.37, 22.5 - LAKE.z, 0.5, () => {
      g.beam([0, 0, 0], [0.28, 1.05, -0.2], 0.022, HUE.brettHell);
      g.box(0.62, 0.36, 0.03, -0.03, -0.25, 0.03, HUE.rot, { rz: -0.25, rx: -0.2, snow: 0.4 });
      g.box(0.16, 0.03, 0.03, 0.28, 1.05, -0.2, HUE.brettHell, DRY);
    });
  },
});

/* -------------------------------------------------------- Lichterkette */
/** Mastwinkel in Grad, 0 = Osten, im Uhrzeigersinn von oben. Lücken: Bachmündung, Einstieg, Steg. Von 276 bis 343 tragen Hütte und Pavillon die Kette. */
const POLES = [8, 25, 42, 58, 74, 90, 106, 122, 150, 167, 184, 201, 219, 237, 253, 276, 343];
const TOP = 2.35;
const poles: readonly (V3 & { readonly length: 3 })[] = POLES.map((d, i) => {
  const [x, z] = shoreAt((d * Math.PI) / 180, 1.03 + (i % 3) * 0.008);
  return [x, ground(x, z), z] as const;
});
const tip = (i: number): V3 => {
  const [x, y, z] = poles[i % poles.length]!, lean = ((i * 7) % 5 - 2) * 0.05;
  return [x * (1 + 0.004 * lean) + lean, y + TOP - Math.abs(lean), z];
};
/** Haken an einer Traufe: Abstand r und Winkel q im Bauwerk, relativ zur Seemitte */
const hook = (b: { readonly x: number; readonly z: number; readonly ry: number }, x: number, y: number, z: number): V3 => [b.x - LAKE.x + x * Math.cos(b.ry) + z * Math.sin(b.ry), heightAt(b.x, b.z) + y, b.z - LAKE.z + z * Math.cos(b.ry) - x * Math.sin(b.ry)];
const last = poles.length - 1;
const ropes: readonly (readonly [V3, V3])[] = [
  ...poles.slice(0, last - 1).map((_, i) => [tip(i), tip(i + 1)] as const),
  [tip(last - 1), hook(HUT, -2.82, 1.96, 1.96)], [hook(HUT, 2.82, 2.05, 1.96), hook(PAVILION, -2.47, 2.45, 1.02)], [hook(PAVILION, 2.47, 2.45, 1.02), tip(last)],
  [tip(last), tip(0)],
];
const spans = ropes.map(([a, b]) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return sag(a, b, Math.min(0.5, l * 0.075), Math.max(6, Math.round(l / 0.5)));
});
const TONES = [WARM, 0xffd9a0, WARM, 0xff8a5a, 0xffd9a0, WARM, 0x9fd6a8] as const;
export const lightChain = model({
  name: 'lichterkette', area: { x0: -24, x1: 24, z0: -16, z1: 16, top: 5.2 },
  base: (g) => {
    poles.forEach(([x, y, z], i) => {
      g.beam([x, y - 0.35, z], tip(i), 0.055, i % 3 ? HUE.brettAlt : HUE.birke, { snow: 0.3 });
      g.ball(0.09, ...tip(i), HUE.schnee, { sy: 0.7 }, 6);
    });
    spans.forEach((p, k) => {
      line(g, p, 0.013, HUE.dunkel);
      // Eine Birne ist kaputt. Man sucht sie seit Jahren.
      p.slice(1, -1).forEach(([x, y, z], i) => bulb(g, x, y - 0.1, z, 0.062, k === 13 && i === 4 ? 0x5a4a40 : TONES[(i + k) % 7]!, k === 13 && i === 4 ? 0 : 3.4));
    });
  },
  detail: (g) => {
    spans.forEach((p) => p.slice(1, -1).forEach(([x, y, z]) => g.cyl(0.026, 0.034, 0.07, x, y - 0.055, z, 0x2b4436, DRY, 4)));
    poles.forEach(([x, y, z], i) => {
      pillow(g, 0.6, 0.16, 0.6, x, y - 0.03, z);
      const [tx, ty, tz] = tip(i);
      g.torus(0.07, 0.02, tx, ty - 0.1, tz, HUE.leine, { rx: Math.PI / 2, snow: 0 });
      if (i % 4 === 1) { // Meisenknödel
        line(g, [[tx, ty - 0.12, tz], [tx + 0.14, ty - 0.2, tz], [tx + 0.14, ty - 0.45, tz]], 0.008, HUE.leine);
        g.ball(0.075, tx + 0.14, ty - 0.5, tz, 0x9a7a4a, DRY, 7);
      }
    });
  },
  lamps: poles.filter((_, i) => i % 5 !== 3).map(([x, y, z]): LampSpot => ({ x: x * 0.985, y: y + 2, z: z * 0.985, r: 5.2, color: WARM, power: 0.42 })),
});

/* --------------------------------------------------------------- Schilf */
export const reeds = model({
  name: 'schilf', area: { x0: -24, x1: 24, z0: -16, z1: 16, top: 3.8 },
  base: (g) => {
    const rng = makeRng(402);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + rng.range(-0.08, 0.08), [cx, cz] = shoreAt(a, 0.985), X = cx + LAKE.x, Z = cz + LAKE.z;
      if ((X > 78.5 && X < 98.5 && Z < 26) || (X > 72.5 && X < 79 && Z < 24) || Math.hypot(X - 62.5, Z - 44) < 3 || Math.hypot(X - 58.6, Z - 37) < 3 || X > 95) continue;
      for (let k = 0, n = 7 + rng.int(8); k < n; k++) {
        const x = cx + rng.range(-0.75, 0.75), z = cz + rng.range(-0.4, 0.4), h = rng.range(0.75, 1.5), lx = rng.range(-0.22, 0.22), lz = rng.range(-0.12, 0.12), y = ground(x, z) - 0.05;
        line(g, [[x, y, z], [x + lx * 0.4, y + h * 0.6, z + lz * 0.4], [x + lx, y + h, z + lz]], 0.02, k % 3 ? 0xa8915a : 0x8d7745, { snow: 0.2 });
        if (k % 3 === 0) g.cyl(0.05, 0.05, 0.24, x + lx, y + h - 0.12, z + lz, 0x5a3d28, DRY, 6);
        if (k % 5 === 0) g.ball(0.06, x + lx, y + h + 0.13, z + lz, HUE.schnee, { sy: 0.7 }, 5);
      }
    }
  },
  detail: (g) => {
    // Geknickte Halme liegen auf dem Eis
    const rng = makeRng(403);
    for (let i = 0; i < 60; i++) {
      const [x, z] = shoreAt(rng() * TAU, 0.965), b = rng() * TAU, l = rng.range(0.25, 0.7);
      if (lakeDist(x + LAKE.x, z + LAKE.z) < 0.9 || z < 2) continue;
      line(g, [[x, ICE + 0.03, z], [x + Math.cos(b) * l, ICE + 0.05, z + Math.sin(b) * l * 0.6]], 0.013, 0xa8915a, { snow: 0.3 });
    }
  },
});

/* --------------------------------------------------- Dünnes Eis am Bach */
/** Absperrung vor der Bachmündung. Ursprung auf dem Eis, Schauseite nach +z zum See. */
export const thinIce = model({
  name: 'duennes-eis', area: { x0: -2.5, x1: 2.5, z0: -0.3, z1: 0.6, top: 1.6 },
  base: (g) => {
    const P: V3[] = [[-2.2, 0.8, 0.3], [-0.75, 0.84, 0], [0.75, 0.82, 0], [2.2, 0.8, 0.3]];
    P.forEach(([x, , z], i) => {
      for (let k = 0; k < 4; k++) g.cyl(0.045, 0.045, 0.23, x + (i - 1.5) * 0.015 * k, k * 0.22 - 0.05, z, k % 2 ? HUE.creme : HUE.rot, { snow: 0.2 }, 7);
      g.cyl(0.17, 0.24, 0.12, x, -0.03, z, HUE.schnee, {}, 9);
    });
    for (let i = 1; i < 4; i++) line(g, sag(P[i - 1]!, P[i]!, 0.12, 8), 0.02, HUE.rot);
    // Dreieck: Eis bricht. Ohne Worte, damit es auch die Kleinen lesen.
    g.box(0.06, 1.25, 0.06, 0, 0, -0.12, HUE.brettAlt);
    slab(g, [[-0.42, 0], [0.42, 0], [0, 0.72]], 0.04, 0, 0.82, -0.05, HUE.rot, { bevel: 0.01, snow: 0.2 });
    slab(g, [[-0.29, 0.075], [0.29, 0.075], [0, 0.57]], 0.03, 0, 0.82, -0.03, HUE.creme, DRY);
  },
  detail: (g) => {
    for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; g.box(0.05, 0.16, 0.012, t * 4.1, 0.55 + Math.cos(t * 9.5) * 0.03, 0.02 + Math.abs(t) * 0.5, i % 2 ? HUE.creme : HUE.rot, { rz: Math.sin(i * 2) * 0.25, snow: 0 }); }
    const z = 0.0, y = 0.93;
    for (const [a, b] of [[[-0.2, 0.03], [-0.05, 0.0]], [[-0.05, 0], [0.0, -0.05]], [[0.03, -0.05], [0.07, 0.02]], [[0.07, 0.02], [0.2, 0.04]]] as const) g.beam([a[0], y + a[1], z], [b[0], y + b[1], z], 0.012, HUE.nacht, DRY);
    // Eine Mütze schwimmt, darunter wird gewinkt
    g.ball(0.055, 0.01, y + 0.15, z, HUE.rot, { snow: 0, sz: 0.3 }, 7);
    g.beam([-0.02, y + 0.02, z], [-0.1, y + 0.18, z], 0.014, HUE.nacht, DRY);
  },
});
