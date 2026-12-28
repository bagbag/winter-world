import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { SignSpot } from '../../model.ts';
import { C, DRY, gedreht, platte } from './kit.ts';

/** Kirchplatz und Gassenhof, alles in Tischkoordinaten. Der Platz liegt westlich des Turms, vor der Tür bleibt es frei. */
export const BRUNNEN = { x: -26.75, z: -14.95, r: 1.05 } as const;
export const GARDEROBE = { x: -24.02, z: -13.18 } as const;
const TAFEL_X = -25.95;
export const HOF = { x: 9.6, z: -16.2 } as const;
export const LATERNEN = [[-28.75, -17.3], [-24.55, -17.0], [6.7, -18.6], [12.9, -14.0]] as const;

export function laterne(g: Geo, x: number, z: number, q: number): void {
  g.at(x, 0, z, 0, () => {
    g.cyl(0.17, 0.22, 0.24, 0, 0, 0, 0x26332e, {}, 8);
    g.cyl(0.05, 0.075, 2.0, 0, 0.2, 0, 0x26332e, {}, 7);
    g.torus(0.09, 0.03, 0, 1.25, 0, 0x26332e, { rx: Math.PI / 2 });
    g.cyl(0.19, 0.11, 0.38, 0, 2.2, 0, 0xffd08a, { glow: 3.4, snow: 0, q }, 6);
    g.cone(0.27, 0.22, 0, 2.58, 0, 0x26332e, {}, 6);
    g.ball(0.045, 0, 2.83, 0, C.gold, { snow: 0.2 }, 6);
  });
}
/** Bank für zwei, Blick nach +z */
export function bank(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, 0, z, ry, () => {
    for (const k of [0, 1, 2]) g.box(1.5, 0.05, 0.13, 0, 0.42, -0.14 + k * 0.15, C.holzHell, { snow: 0.5 });
    for (const k of [0, 1]) g.box(1.5, 0.13, 0.04, 0, 0.58 + k * 0.19, -0.26 - k * 0.03, C.holzHell, { rx: -0.14, snow: 0.6 });
    for (const s of [-1, 1]) {
      g.box(0.06, 0.42, 0.4, s * 0.62, 0, 0, C.eisen, DRY);
      g.box(0.06, 0.9, 0.05, s * 0.62, 0, -0.27, C.eisen, { rx: -0.1, snow: 0 });
    }
    g.ball(0.3, -0.42, 0.46, -0.02, C.schnee, { sy: 0.28, sz: 0.6 }, 8);
  });
}
/** Flaches Pflaster, darauf geht man eben */
function pflaster(g: Geo, x0: number, x1: number, z0: number, z1: number, seed: number, da: (x: number, z: number) => boolean, hub = 0): void {
  const r = makeRng(seed);
  for (let z = z0, i = 0; z < z1; z += 0.42, i++) for (let x = x0 + (i % 2) * 0.3; x < x1; x += 0.6) {
    if (!da(x, z) || r() < 0.06) continue;
    g.box(0.56, 0.05, 0.38, x + r() * 0.02, hub - 0.018 + r() * 0.008, z, [0xb9ada0, 0xa89c90, 0xc6baa9, 0x9d9389][Math.floor(r() * 4)]!, { snow: 0.52 });
  }
}

export function platzGrund(g: Geo): void {
  // Schirmbrunnen: Becken, Säule, Kind mit Schirm
  g.at(BRUNNEN.x, 0, BRUNNEN.z, Math.PI / 8, () => {
    const R = BRUNNEN.r;
    g.cyl(R + 0.2, R + 0.24, 0.12, 0, -0.05, 0, C.sockel, { snow: 0.7 }, 8);
    gedreht(g, [[R + 0.02, 0.05], [R - 0.06, 0.14], [R - 0.04, 0.44], [R + 0.08, 0.5], [R + 0.08, 0.6], [R - 0.12, 0.6], [R - 0.12, 0.4]], 0, 0, 0, C.stein, {}, 8);
    g.cyl(R - 0.1, R - 0.1, 0.05, 0, 0.42, 0, 0x9fcbe0, { snow: 0.3 }, 8);
    gedreht(g, [[0.42, 0.44], [0.3, 0.56], [0.2, 0.7], [0.17, 1.15], [0.3, 1.25], [0.3, 1.34], [0, 1.35]], 0, 0, 0, C.werk, {}, 10);
  });
  g.at(BRUNNEN.x, 1.34, BRUNNEN.z, 0.35, () => {
    const B = 0x5f8a78;
    for (const s of [-1, 1]) { g.cyl(0.055, 0.065, 0.26, s * 0.075, 0, 0, B, DRY, 7); g.ball(0.075, s * 0.075, 0.04, 0.04, B, { sz: 1.5, sy: 0.7 }, 7); }
    g.cyl(0.1, 0.23, 0.42, 0, 0.22, 0, B, DRY, 10);
    g.ball(0.14, 0, 0.76, 0, B, DRY, 10);
    g.cyl(0.05, 0.17, 0.12, 0, 0.82, 0, B, { snow: 0.6 }, 8);
    g.beam([0.1, 0.56, 0.02], [0.2, 0.72, 0.14], 0.045, B, DRY);
    g.beam([-0.1, 0.56, 0], [-0.3, 0.42, 0.12], 0.04, B, DRY);
    g.beam([0.2, 0.5, 0.14], [0.2, 1.3, 0.14], 0.02, C.kupferHell, DRY);
    // Schirm; das Wasser lief einmal über seinen Rand
    gedreht(g, [[0.78, 1.0], [0.6, 1.18], [0.32, 1.3], [0, 1.34]], 0.2, 0, 0.14, 0x3f7f9a, {}, 8);
    gedreht(g, [[0, 1.31], [0.32, 1.27], [0.6, 1.15], [0.77, 0.98]], 0.2, 0, 0.14, 0x2c5b70, DRY, 8);
    gedreht(g, [[0.6, 1.2], [0.56, 1.27], [0.3, 1.39], [0, 1.43]], 0.2, 0, 0.14, C.schnee, {}, 10);
  });
  bank(g, -27.3, -18.2, 0);
  bank(g, -18.35, -15.7, Math.PI / 2);
}

export function platzNah(g: Geo): void {
  pflaster(g, -29.1, -24.2, -17.6, -11.9, 5, (x, z) => x + 29.5 > (z + 17) * 0.2 && Math.hypot(x - BRUNNEN.x, z - BRUNNEN.z) > 1.1 && !(x > -24.4 && z < -13.4));
  // Überlappt das erste Feld und liegt darum tiefer.
  pflaster(g, -24.1, -19.4, -13.25, -11.85, 6, () => true, -0.011);
  // Eis am Brunnen: Zapfen am Schirm, zwei Strahlen mitten im Fallen
  const r = makeRng(9), c = Math.cos(0.35), s = Math.sin(0.35), sx = BRUNNEN.x + 0.2 * c + 0.14 * s, sz = BRUNNEN.z - 0.2 * s + 0.14 * c;
  for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, l = 0.12 + r() ** 2 * 0.5; g.cone(0.02 + l * 0.07, -l, sx + Math.cos(a) * 0.75, 2.36, sz + Math.sin(a) * 0.75, 0xcfe9f6, DRY, 5); }
  for (const a of [0.6, 2.7, 4.6]) { const x = sx + Math.cos(a) * 0.75, z = sz + Math.sin(a) * 0.75; if (Math.hypot(x - BRUNNEN.x, z - BRUNNEN.z) > 0.86) continue; g.cyl(0.05, 0.09, 1.92, x, 0.45, z, C.eis, DRY, 6); g.cone(0.2, 0.3, x, 0.45, z, C.eis, DRY, 7); }
  // Eine Badeente war schneller drin als draußen
  g.at(BRUNNEN.x + 0.5, 0.47, BRUNNEN.z + 0.55, 0.7, () => {
    g.ball(0.12, 0, 0.05, 0, 0xffcc33, { sz: 1.3, snow: 0 }, 9);
    g.ball(0.08, 0, 0.17, 0.08, 0xffcc33, DRY, 9);
    g.cone(0.03, 0.08, 0, 0.16, 0.16, 0xe8702a, { rx: Math.PI / 2, snow: 0 }, 6);
    for (const k of [-1, 1]) g.ball(0.013, k * 0.035, 0.2, 0.145, 0x1d1510, DRY, 5);
    g.cyl(0.1, 0.1, 0.02, 0, 0.225, 0.07, C.rot, DRY, 9);
    g.ball(0.035, 0, 0.27, 0.07, 0xf6efe0, DRY, 6);
  });
  for (let i = 0; i < 9; i++) g.ball(0.17 + r() * 0.1, BRUNNEN.x + Math.cos(i * 0.7) * 1.02, 0.6, BRUNNEN.z + Math.sin(i * 0.7) * 1.02, C.schnee, { sy: 0.32 }, 7);
  // Schneeballgarderobe: Bord mit Haken, darüber die Bitte
  g.at(GARDEROBE.x, 0, GARDEROBE.z, 0, () => {
    for (const k of [-1, 1]) g.box(0.06, 1.5, 0.06, k * 0.5, 0, -0.1, C.holz);
    for (const y of [0.32, 0.6]) g.box(1.12, 0.04, 0.3, 0, y - 0.02, 0, C.holzHell, { snow: 0.2 });
    g.box(1.1, 0.46, 0.04, 0, 1.02, -0.1, C.holz, DRY);
    g.box(1.2, 0.05, 0.22, 0, 1.5, -0.06, C.holz);
    for (let i = 0; i < 5; i++) { g.box(0.09, 0.07, 0.01, -0.4 + i * 0.2, 0.52, 0.155, 0xf6efe0, DRY); g.box(0.09, 0.07, 0.01, -0.4 + i * 0.2, 0.24, 0.155, 0xf6efe0, DRY); }
  });
  // Schaukasten
  g.at(TAFEL_X, 0, -12.95, 0.12, () => {
    for (const k of [-1, 1]) g.cyl(0.045, 0.055, 1.95, k * 0.62, 0, 0, C.eisen, {}, 7);
    g.box(1.2, 0.86, 0.1, 0, 0.86, 0, C.holz, DRY);
    g.roof(1.5, 0.24, 0.42, 0, 1.76, 0, C.schiefer);
    g.box(0.9, 0.03, 0.05, 0, 1.68, 0.08, C.licht, { glow: 2.4, snow: 0 });
  });
  fahrrad(g, -19.05, -14.55, Math.PI / 2 - 0.05);
  // Schneeschieber und ein sehr ordentlicher Haufen
  g.at(-24.85, 0, -18.7, 0, () => {
    g.ball(0.8, 0, 0, 0, C.schnee, { sy: 0.7, sz: 0.8 }, 12);
    g.ball(0.5, 0.35, 0.1, 0.45, C.schnee, { sy: 0.7 }, 10);
    g.beam([-0.2, 0.45, 0.2], [-0.5, 1.5, 0.45], 0.025, C.holzHell, DRY);
    g.box(0.5, 0.36, 0.05, -0.12, 0.2, 0.13, C.rot, { rx: -0.3, rz: -0.25 });
    g.beam([0.1, 0.5, 0], [0.1, 0.95, 0], 0.012, C.holz, DRY);
    platte(g, [[0, 0], [0.26, 0.08], [0, 0.17]], 0.01, 0.1, 0.78, 0, C.rot, DRY, true);
  });
}
/** Dienstrad mit gestrickter Sattelhaube, im Korb die Gesangbücher */
function fahrrad(g: Geo, x: number, z: number, ry: number): void {
  g.at(x, 0, z, ry, () => {
    const R = 0.3, blau = 0x2f5d7a;
    for (const k of [-0.48, 0.48]) { g.torus(R, 0.02, k, R + 0.02, 0, 0x1d1b1a, { snow: 0.5 }); for (let i = 0; i < 4; i++) g.beam([k - Math.cos(i * 0.785) * R, R + 0.02 - Math.sin(i * 0.785) * R, 0], [k + Math.cos(i * 0.785) * R, R + 0.02 + Math.sin(i * 0.785) * R, 0], 0.005, 0xb9b9b9, DRY); }
    for (const [a, b] of [[[-0.48, 0.32], [-0.08, 0.3]], [[-0.48, 0.32], [-0.18, 0.72]], [[-0.18, 0.76], [-0.08, 0.3]], [[-0.08, 0.3], [0.34, 0.68]], [[-0.18, 0.66], [0.34, 0.72]], [[0.48, 0.32], [0.32, 0.92]]] as const) g.beam([a[0], a[1], 0], [b[0], b[1], 0], 0.017, blau, DRY);
    g.beam([0.3, 0.92, -0.22], [0.3, 0.92, 0.22], 0.016, 0x2a2521, DRY);
    g.ball(0.11, -0.19, 0.82, 0, C.rot, { sx: 1.4, sy: 0.55, snow: 0.3 }, 8);
    g.ball(0.035, -0.32, 0.86, 0, 0xf6efe0, DRY, 6);
    g.box(0.24, 0.18, 0.3, 0.52, 0.72, 0, 0xb98a4e, { snow: 0.2 });
    for (let i = 0; i < 3; i++) g.box(0.045, 0.2, 0.17, 0.46 + i * 0.06, 0.8, 0.02 - i * 0.02, [0x35506b, 0x8c2f2b, 0x2f5d4a][i]!, { rz: 0.1 * i, snow: 0.2 });
    g.ball(0.045, 0.42, 0.88, 0, C.licht, { glow: 1.2, snow: 0 }, 6);
    g.beam([-0.1, 0.3, 0], [-0.16, 0.0, 0.2], 0.012, C.eisen, DRY);
  });
}

/** Hof hinter den Häusern: Linde mit Rundbank und Pumpe */
export function hofGrund(g: Geo): void {
  g.at(HOF.x, 0, HOF.z, 0, () => {
    g.cyl(0.16, 0.26, 1.5, 0, -0.05, 0, 0x5a4534, { snow: 0.3 }, 8);
    const r = makeRng(31), ast = (x: number, y: number, z: number, a: number, b: number, l: number, d: number, n: number): void => {
      const X = x + Math.cos(a) * Math.cos(b) * l, Y = y + Math.sin(b) * l, Z = z + Math.sin(a) * Math.cos(b) * l;
      g.beam([x, y, z], [X, Y, Z], d, 0x5a4534, { snow: 0.8 });
      if (n) for (let i = 0; i < 3; i++) ast(X, Y, Z, a + (i - 1) * 0.85 + r.range(-0.3, 0.3), Math.min(1.45, b + r.range(-0.25, 0.4)), l * r.range(0.62, 0.8), d * 0.6, n - 1);
      else g.ball(0.05, X, Y - 0.05, Z, r() < 0.5 ? C.licht : 0xffe2b0, { glow: 2.4, snow: 0 }, 5);
    };
    for (let i = 0; i < 6; i++) ast(0, 1.15 + (i % 3) * 0.14, 0, i * 1.05, 0.75 + (i % 2) * 0.3, 0.95, 0.075, 2);
    // Rundbank
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.at(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72, a, () => {
        g.box(0.62, 0.06, 0.36, 0, 0.42 + (i % 2) * 0.004, 0, C.holzHell, { snow: i % 3 ? 0.4 : 1 });
        g.box(0.07, 0.425, 0.3, 0.27, 0, 0, C.eisen, DRY);
      });
    }
  });
  // Pumpe mit Trog
  g.at(12.2, 0, -18.4, -0.7, () => {
    g.cyl(0.13, 0.17, 1.15, 0, 0, 0, 0x2f5d4a, {}, 10);
    gedreht(g, [[0.17, 1.12], [0.2, 1.2], [0.1, 1.36], [0, 1.4]], 0, 0, 0, 0x2f5d4a, {}, 10);
    g.beam([0, 0.92, 0.1], [0, 0.86, 0.38], 0.05, 0x2f5d4a);
    g.cone(0.045, -0.3, 0, 0.84, 0.38, C.eis, DRY, 6);
    g.beam([-0.12, 1.08, 0], [-0.52, 0.72, 0], 0.028, C.eisen);
    g.box(1.1, 0.36, 0.5, 0, 0.0, 0.52, C.holz);
    g.box(0.96, 0.04, 0.38, 0, 0.35, 0.52, 0xa9d2e4, { snow: 0.4 });
  });
}
export function hofNah(g: Geo): void {
  const r = makeRng(12);
  pflaster(g, 7.4, 12.0, -18.4, -14.0, 13, (x, z) => { const d = Math.hypot(x - HOF.x, z - HOF.z); return d > 0.5 && d < 1.9; });
  // Eine Katze hält die Rundbank besetzt, die Meisen warten
  g.at(HOF.x + 0.5, 0.48, HOF.z + 0.52, 0.7, () => {
    g.ball(0.15, 0, 0.1, -0.03, 0xd98a3a, { sz: 1.35, sy: 0.85, snow: 0 }, 9);
    g.ball(0.095, 0, 0.22, 0.15, 0xd98a3a, DRY, 9);
    for (const s of [-1, 1]) g.cone(0.035, 0.07, s * 0.055, 0.28, 0.14, 0xb96f2a, DRY, 4);
    g.torus(0.13, 0.03, 0.06, 0.05, 0.06, 0xb96f2a, { rx: Math.PI / 2, snow: 0 });
  });
  g.at(HOF.x - 0.75, 1.72, HOF.z + 0.5, 0.3, () => {
    g.beam([0, 0.5, 0], [0, 0.2, 0], 0.01, C.holz, DRY);
    g.box(0.3, 0.03, 0.3, 0, -0.04, 0, C.holzHell);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.02, 0.2, 0.02, a * 0.12, 0, b * 0.12, C.holz, DRY);
    g.roof(0.42, 0.14, 0.4, 0, 0.18, 0, C.rot);
    for (let i = 0; i < 3; i++) g.ball(0.035, -0.08 + i * 0.08, 0.02, r() * 0.1, i % 2 ? 0x3f78b8 : 0xe2c04c, DRY, 6);
  });
  for (let i = 0; i < 5; i++) g.ball(0.09, 13.1 + (i % 3) * 0.17, 0.08 + (i > 2 ? 0.14 : 0), -17.2 + (i % 2) * 0.05, C.schnee, {}, 7);
}
/** Schneeball in der Garderobe; Ursprung ist sein Platz auf dem Bord */
export const schneeball = (g: Geo): void => void g.ball(0.085, 0, 0.08, 0, 0xf4f8ff, {}, 8);
export const BÄLLE: readonly (readonly [number, number, number])[] = Array.from({ length: 10 }, (_, i) => [GARDEROBE.x - 0.4 + (i % 5) * 0.2, i < 5 ? 0.6 : 0.32, GARDEROBE.z + 0.02] as const);

export const TAFEL: Omit<SignSpot, 'text'> = { w: 1.04, h: 0.7, at: [TAFEL_X + Math.sin(0.12) * 0.06, 1.28, -12.95 + 0.06], ry: 0.12, o: { bg: '#f3ead2', fg: '#3a2a1c', border: '#8a5a34', px: 190, lamp: 1.1 } };
export const BITTE: SignSpot = { text: 'Schneebälle bitte\nhier abgeben', w: 1.02, h: 0.38, at: [GARDEROBE.x, 1.25, GARDEROBE.z - 0.075], ry: 0, o: { bg: '#5a3b26', fg: '#f3e6c4', px: 200 } };
