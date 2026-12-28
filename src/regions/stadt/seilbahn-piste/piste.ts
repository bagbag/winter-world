import { noise2, smooth } from '../../../core/math.ts';
import { Path, pose, spline } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt, skiPath } from '../../../world/layout.ts';
import { C, DRY, iceLantern, snowPad } from '../bergdorf/kit.ts';
import { B, lichter, skier } from './kit.ts';

const o = pose();
/** Punkt an der Piste, `off` rechts der Fahrt */
const spot = (s: number, off: number) => { skiPath.at(s, o, off); return { x: o.x, z: o.z, y: heightAt(o.x, o.z), ry: Math.atan2(o.dx, o.dz) }; };
/** Tore im Wechsel links und rechts, die Fahrer schwingen dazwischen (Ausschlag 1,7). */
const TORE = Array.from({ length: 8 }, (_, k) => ({ ...spot(6.5 + k * 4.1, k % 2 ? 2.75 : -2.75), k }));
/** Rahmen quer über die Piste: Start und Ziel */
const START = spot(2.2, 0), ZIEL = spot(skiPath.len - 2.6, 0);
/** Hier ist Benno neulich abgebogen. */
const LOCH = spot(25.5, 3.6);
/** Übungshang: Der Bandlauf ist ein Rollbandmaß. */
const BAND = { x: 92.95, x1: 92.7, z0: -0.75, z1: -5.3 } as const, HAUS = { x: 93, z: -0.2 } as const;
const bandY = (t: number) => 0.14 + (heightAt(BAND.x1, BAND.z1) + 0.12 - 0.14) * t;
const BAND_L = Math.hypot(BAND.z1 - BAND.z0, bandY(1) - bandY(0)), KIPP = Math.atan2(bandY(1) - bandY(0), BAND.z0 - BAND.z1), BAND_RY = Math.atan2(BAND.x1 - BAND.x, BAND.z1 - BAND.z0);
const LEHRER = { x: 89.4, z: -1.1 } as const;
export const PODEST = { x: 94.0, z: 0.05 } as const;

export function pisteBase(g: Geo): void {
  for (const t of TORE) {
    const c = t.k % 2 ? 0x2f63a0 : 0xc23a35;
    g.at(t.x, t.y, t.z, 0, () => {
      for (const s of [-1, 1]) g.cyl(0.028, 0.034, 1.35, s * 0.42, -0.2, 0, c, DRY, 6);
      g.box(0.8, 0.5, 0.025, 0, 0.55, 0, c, { snow: 0.1 }).box(0.8, 0.09, 0.03, 0, 0.75, 0, B.creme, DRY);
    });
  }
  for (const [p, w, h, c] of [[START, 1.7, 2.25, B.rot], [ZIEL, 2.35, 2.5, B.gruen]] as const) {
    const side = (s: number) => { const c = Math.cos(p.ry), n = -Math.sin(p.ry); return heightAt(p.x + c * w * s, p.z + n * w * s) - p.y; };
    g.at(p.x, p.y, p.z, p.ry, () => {
      for (const s of [-1, 1]) g.box(0.16, h + 0.4 - side(s), 0.16, s * w, side(s) - 0.4, 0, C.holzDunkel);
      g.box(w * 2 + 0.3, 0.12, 0.3, 0, h, 0, C.holzDunkel).box(w * 2 + 0.05, 0.56, 0.05, 0, h - 0.6, 0, c, DRY);
    });
  }
  // Rollbandmaß: Gehäuse, Rampe, Band
  g.at(HAUS.x, 0, HAUS.z, BAND_RY, () => {
    g.cyl(0.62, 0.62, 0.62, 0, 0.27, 0, 0xe9b83a, { rz: Math.PI / 2, snow: 0.6 }, 22).cyl(0.5, 0.5, 0.66, 0, 0.25, 0, B.gummi, { rz: Math.PI / 2, snow: 0.2 }, 22).cyl(0.3, 0.3, 0.7, 0, 0.23, 0, 0xe9b83a, { rz: Math.PI / 2, snow: 0.2 }, 18);
    g.box(0.62, 0.55, 0.62, 0, -0.06, 0.3, 0xe9b83a, DRY);
  });
  g.at(BAND.x, bandY(0), BAND.z0, BAND_RY, () => {
    g.box(0.72, 0.09, BAND_L, 0, (bandY(1) - bandY(0)) / 2 - 0.14, (BAND.z0 - BAND.z1) / 2, C.holzDunkel, { rx: -KIPP, snow: 0.3 });
    g.box(0.52, 0.03, BAND_L, 0, (bandY(1) - bandY(0)) / 2 - 0.045, (BAND.z0 - BAND.z1) / 2, 0xf2c744, { rx: -KIPP, snow: 0 });
  });
  for (const t of [0.25, 0.5, 0.75]) { const x = BAND.x + (BAND.x1 - BAND.x) * t, z = BAND.z0 + (BAND.z1 - BAND.z0) * t, h = heightAt(x, z), y = bandY(t); if (y - h > 0.25) for (const s of [-1, 1]) g.box(0.08, y - h + 0.1, 0.08, x + s * 0.3, h - 0.2, z, C.holzDunkel, DRY); }
  // Schneemann als Skilehrer, bis Toni Zeit hat
  g.at(LEHRER.x, heightAt(LEHRER.x, LEHRER.z), LEHRER.z, 0.5, () => {
    g.ball(0.46, 0, 0.36, 0, 0xf2f6fb, {}, 12).ball(0.33, 0, 0.94, 0, 0xf2f6fb, {}, 11).ball(0.23, 0, 1.38, 0, 0xf2f6fb, {}, 11);
    g.torus(0.21, 0.04, 0, 1.48, 0, 0xc8302a, { rx: Math.PI / 2 + 0.12, snow: 0 });
    for (const s of [-1, 1]) g.box(0.11, 0.03, 1.5, s * 0.2, 0, 0.12, 0x31608a, DRY);
  });
  // Siegerpodest
  g.at(PODEST.x, 0, PODEST.z, 0, () => { for (const [x, h, c] of [[0, 0.5, B.creme], [-0.6, 0.34, 0xc3cbd2], [0.6, 0.2, C.kupfer]] as const) g.box(0.58, h, 0.56, x, 0, 0, c, { snow: 0.7 }); });
}
export function pisteDetail(g: Geo): void {
  // Schanzkleid: Strohballen am Auslauf
  for (const [x, z, r] of [[95.3, 0.05, 0.1], [96.3, 0.2, -0.05], [97.3, 0.22, 0.04], [98.3, 0.12, -0.12]] as const) g.at(x, heightAt(x, z), z, r, () => { g.box(0.8, 0.38, 0.42, 0, -0.03, 0, C.stroh, { snow: 0.7 }); for (const s of [-0.2, 0.2]) g.box(0.03, 0.39, 0.43, s, -0.03, 0, 0xb5342f, DRY); });
  for (const t of TORE) g.at(t.x, t.y, t.z, 0, () => { for (const s of [-1, 1]) g.ball(0.05, s * 0.42, 1.17, 0, B.creme, DRY, 6).cyl(0.1, 0.16, 0.08, s * 0.42, -0.03, 0, C.schnee, {}, 8); });
  // Zielflagge kariert, Lichter über dem Ziel
  g.at(ZIEL.x, ZIEL.y, ZIEL.z, ZIEL.ry, () => {
    for (let i = 0; i < 18; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) g.box(0.25, 0.09, 0.02, -2.18 + i * 0.256, 1.9 + k * 0.37 + 0.02 * k, 0.035, B.creme, DRY);
    lichter(g, [-2.35, 2.62, 0.1], [2.35, 2.62, 0.1], 14, 0.2);
  });
  g.at(START.x, START.y, START.z, START.ry, () => { for (const s of [-1, 1]) { snowPad(g, 0.5, 0.5, 0.2, s * 1.7, -0.04, 0, { n: 10, seed: s + 4 }); skier(g, s * 1.45, 0, 0.05, s < 0 ? 0x3f78b8 : 0xd9a83a, { rx: -0.05 }); } });
  // Zwei Ski, ein Stock und eine Mütze. Benno selbst ist schon wieder oben.
  g.at(LOCH.x, LOCH.y, LOCH.z, 0.4, () => {
    snowPad(g, 1.3, 1.2, 0.3, 0, -0.08, 0, { seed: 12 });
    for (const [x, r] of [[-0.12, 0.2], [0.14, -0.26]] as const) g.box(0.08, 1.05, 0.03, x, 0.1, 0, 0xc8302a, { rz: r, rx: -0.1, snow: 0.1 }).box(0.08, 0.15, 0.03, x - Math.sin(r) * 0.56, 1.1, 0.04, B.creme, { rz: r, rx: 0.4, snow: 0 });
    g.beam([0.5, 0, 0.2], [0.62, 0.72, 0.1], 0.013, B.stahl, DRY).cyl(0.06, 0.06, 0.01, 0.6, 0.6, 0.12, C.eisen, DRY, 8);
    g.ball(0.13, -0.5, 0.17, 0.35, 0xd9a83a, { sy: 0.75, snow: 0 }, 9).torus(0.12, 0.03, -0.5, 0.13, 0.35, B.creme, { rx: Math.PI / 2, snow: 0 }).ball(0.045, -0.5, 0.29, 0.35, B.creme, DRY, 6);
  });
  // Schwünge im Schnee
  for (let s = 5, k = 0; s < skiPath.len - 4; s += 0.42, k++) {
    const a = spot(s, Math.sin(s * 0.75) * 1.7), b = spot(s + 0.42, Math.sin((s + 0.42) * 0.75) * 1.7);
    for (const e of [-0.09, 0.09]) g.beam([a.x + e, a.y - 0.028, a.z], [b.x + e, b.y - 0.028, b.z], 0.038, 0xb4c2d6, DRY);
  }
  // Bandmaß: Schraube, Gurtlasche
  g.at(HAUS.x, 0, HAUS.z, BAND_RY, () => { for (const s of [-1, 1]) g.cyl(0.08, 0.08, 0.03, s * 0.36, 0.565, 0, C.messing, { rz: Math.PI / 2, snow: 0 }, 9).box(0.03, 0.1, 0.02, s * 0.385, 0.53, 0, C.eisen, DRY); g.cone(0.07, 0.1, 0, 1.2, 0.1, C.eisen, DRY, 8); });
  // Lehrer: Augen, Mund, Rübe, Skibrille, Stöcke, Trillerpfeife
  g.at(LEHRER.x, heightAt(LEHRER.x, LEHRER.z), LEHRER.z, 0.5, () => {
    g.box(0.34, 0.1, 0.06, 0, 1.38, 0.19, 0x2b3035, DRY).box(0.29, 0.065, 0.07, 0, 1.4, 0.2, 0xe07a2c, DRY).cone(0.035, 0.24, 0, 1.31, 0.3, 0xe07a2c, { rx: Math.PI / 2, snow: 0 }, 7);
    for (let i = 0; i < 5; i++) g.ball(0.018, (i - 2) * 0.045, 1.245 + Math.abs(i - 2) * 0.012, 0.2, C.eisen, DRY, 5);
    for (const s of [-1, 1]) g.beam([s * 0.28, 1.02, 0.05], [s * 0.62, 1.12, 0.22], 0.022, C.holz, DRY).beam([s * 0.62, 1.18, 0.22], [s * 0.72, 0, 0.3], 0.013, B.stahl, DRY).cyl(0.06, 0.06, 0.01, s * 0.71, 0.1, 0.29, C.eisen, DRY, 8);
    g.torus(0.24, 0.05, 0, 1.17, 0, B.gruen, { rx: Math.PI / 2, snow: 0 }).box(0.1, 0.34, 0.04, 0.12, 0.84, 0.3, B.gruen, { rx: -0.1, snow: 0 }).cyl(0.03, 0.03, 0.05, -0.05, 0.98, 0.33, C.messing, DRY, 7);
    for (let i = 0; i < 3; i++) g.ball(0.032, 0, 0.62 - i * 0.17 + 0.2, 0.33 + i * 0.05, C.eisen, DRY, 5);
  });
  // Hütchen für den Pflug
  for (let i = 0; i < 5; i++) { const [x, z] = BOGEN[i]!; g.cone(0.11, 0.26, x, heightAt(x, z), z, i % 2 ? 0x2f63a0 : 0xe07a2c, { snow: 0.1 }, 9).cyl(0.13, 0.13, 0.036, x, heightAt(x, z) - 0.006, z, C.eisen, DRY, 9); }
  g.at(PODEST.x, 0, PODEST.z, 0, () => { g.cyl(0.05, 0.03, 0.12, 0, 0.6, 0, C.messing, DRY, 8).cyl(0.07, 0.05, 0.12, 0, 0.7, 0, C.messing, DRY, 8).cyl(0.06, 0.06, 0.1, 0, 0.5, 0, C.holzDunkel, DRY, 8); });
  iceLantern(g, 88.6, heightAt(88.6, -0.4), -0.4); iceLantern(g, 91.9, heightAt(91.9, 0.2), 0.2);
  for (let i = 0; i < 9; i++) { const x = 88.1 + i * 0.42; g.cyl(0.03, 0.04, 0.6, x, heightAt(x, 0.9) - 0.1, 0.9, i % 2 ? C.holzHell : C.holz, { snow: 0.4, rz: (noise2(i * 3, 1) - 0.5) * 0.2 }, 5); if (i) g.beam([x - 0.42, 0.36, 0.9], [x, 0.36, 0.9], 0.02, C.holz); }
}
/** Hütchen neben der Spur der Kinder */
const BOGEN = [[91.35, -4.1], [89.9, -3.3], [91.15, -2.5], [90.0, -1.7], [91.5, -1.0]] as const;

export const PISTENSCHILDER = (sign: (s: { text: string; w: number; h: number; at: readonly [number, number, number]; ry: number; o?: { bg?: string; fg?: string; px?: number; font?: string; border?: string } }) => void): void => {
  const face = (p: typeof START, y: number, d: number): readonly [number, number, number] => [p.x + Math.sin(p.ry) * d, p.y + y, p.z + Math.cos(p.ry) * d];
  sign({ text: 'START', w: 1.7, h: 0.44, at: face(START, 1.71, 0.035), ry: START.ry, o: { bg: '#b5342f', fg: '#f6e7bd', px: 140, border: '' } });
  sign({ text: 'ZIEL', w: 1.7, h: 0.52, at: face(ZIEL, 2.18, 0.05), ry: ZIEL.ry, o: { bg: '#2f5a46', fg: '#f6e7bd', px: 160, border: '' } });
  sign({ text: 'Übungshang · 1 Lehrer\nim Winter: Schnee', w: 1.2, h: 0.4, at: [89.8, 0.66, 0.97], ry: 0, o: { bg: '#e9b83a', fg: '#2a2118', px: 200 } });
  sign({ text: '1', w: 0.2, h: 0.24, at: [PODEST.x, 0.27, PODEST.z + 0.29], ry: 0, o: { bg: '#f1e6cd', fg: '#2a2118', px: 260, border: '' } });
  sign({ text: 'auch\ndabei', w: 0.4, h: 0.17, at: [PODEST.x + 0.6, 0.1, PODEST.z + 0.29], ry: 0, o: { bg: '#c8703a', fg: '#2a2118', px: 260, border: '' } });
};

/* ---------------------------------------------------------- Kinder */
const TALFAHRT = new Path(spline([[92.4, -5.6], [91.3, -5.0], [90.4, -4.1], [90.55, -3.2], [90.7, -2.4], [90.4, -1.6], [90.9, -0.7], [92.0, 0.35], [92.75, 0.55]]));
const HINAUF = BAND_L / 0.62, HINAB = TALFAHRT.len / 0.85, RUNDE = HINAUF + HINAB + 4;
/** Vier Kinder auf dem Übungshang: mit dem Bandmaß hinauf, im Pflug hinunter. Nur Bild, die Fahrer der großen Piste kommen aus der Simulation. */
export const skihasen: readonly Folk[] = [0, 1, 2, 3].map((i) => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 0.72, coat: [0.02, 0.13, 0.58, 0.8][i]!, hat: [0.55, 0.95, 0.12, 0.3][i]!, pose: 'ski', hold: '', carry: false, alpha: 0, name: 'Skihase', kind: 'kind' }));
export function hasen(w: World): void {
  const day = smooth(9, 9.3, w.hour) * (1 - smooth(15.7, 16, w.hour));
  skihasen.forEach((f, i) => {
    f.alpha = day;
    if (!day) return;
    let t = (w.cable / 1.9 + (i * RUNDE) / 4) % RUNDE;
    if (t < HINAUF) {
      const u = 0.12 + (t / HINAUF) * 0.88;
      Object.assign(f, { x: BAND.x + (BAND.x1 - BAND.x) * u, z: BAND.z0 + (BAND.z1 - BAND.z0) * u, y: bandY(u), heading: BAND_RY, pose: 'steh', hold: '' });
      return;
    }
    t = Math.max(0, t - HINAUF - 0.6);
    const s = Math.min(TALFAHRT.len, t * 0.85);
    TALFAHRT.at(s, o);
    Object.assign(f, { x: o.x, z: o.z, y: Math.max(heightAt(o.x, o.z), s < 0.5 ? bandY(1) * (1 - s * 2) + heightAt(o.x, o.z) * s * 2 : -9), heading: Math.atan2(o.dx, o.dz), pose: s < TALFAHRT.len ? 'ski' : 'jubel' });
  });
}
/** Striche auf dem Band, Ursprung am unteren Ende, Abstand 0,2 */
export const BANDLAUF = { at: [BAND.x, bandY(0), BAND.z0] as const, ry: BAND_RY, rx: -KIPP, length: BAND_L, step: 0.8 } as const;
export function striche(g: Geo): void {
  const n = Math.floor(BANDLAUF.length / 0.2) - 4;
  for (let i = 0; i < n; i++) g.box(i % 4 ? 0.16 : 0.34, 0.012, 0.025, i % 4 ? -0.17 : -0.08, -0.03, i * 0.2, B.gummi, DRY);
}
