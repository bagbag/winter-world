import * as THREE from 'three';
import { TAU, noise2, smooth } from '../../../core/math.ts';
import { Skin, color, type P3 } from '../../../view/flora/skin.ts';
import { boulder } from '../../../view/flora/undergrowth.ts';
import type { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import { DRY, F, fuss, modell, platte, weich } from './kit.ts';
import { BACH, FLASCHE } from './lage.ts';

const lauf = weich(BACH), SCHRITT = 0.3, N = Math.round(lauf.len / SCHRITT);
/** Uferpunkte von außen nach innen: Abstand als Anteil der Breite, Höhe über dem Eis (null: auf dem Gelände) */
const UFER = [[1.95, null], [1.5, 0.15], [1.14, 0.12], [1, -0.01]] as const;
/** Schritte quer über das Eis */
const QUER = 8;
const TIEF = color(0x6f97b2), HELL = color(0xb9d3df), WEISS = color(0xe4ebf5), SCHATTEN = color(0xc3d0e2), PULVER = color(0xdce6f1);
/** An der Quelle beginnt er spitz, danach wird er langsam breiter. */
const breit = (s: number): number => 0.62 * Math.min(1, 0.22 + s * 0.45) * (0.72 + 0.28 * Math.min(1, s / 8)) + (noise2(s * 0.9, 4) - 0.5) * 0.16 * Math.min(1, s);

/** Punkt `u` Breiten neben der Mitte. Das Eis liegt auf dem höchsten Punkt seines Betts, die Ufer sind aufgeworfener Schnee. */
function punkt(s: number, u: number, h: number | null = 0): P3 {
  const o = lauf.at(s, { x: 0, y: 0, z: 0, dx: 1, dz: 0 }), b = breit(s), am = (v: number): readonly [number, number] => [o.x - o.dz * v * b, o.z + o.dx * v * b], [x, z] = am(u);
  if (h === null) return [x, heightAt(x, z) - 0.04, z];
  return [x, Math.max(...[-1, 0, 1].map((v) => heightAt(...am(v)))) + 0.035 + h * (0.7 + noise2(s + u * 3, 8) * 0.7), z];
}
/** Zur Mitte hin tiefer und dunkler, dazwischen verwehter Pulverschnee */
function eisfarbe(s: number, u: number, c: THREE.Color): THREE.Color {
  const pulver = smooth(0.56, 0.7, noise2(s * 0.75 + u * 0.5, u * 1.1 + 20) + Math.abs(u) ** 4 * 0.12);
  return c.copy(HELL).lerp(TIEF, 1 - smooth(0.1, 0.95, Math.abs(u) + (noise2(s * 1.7, u * 2) - 0.5) * 0.3)).lerp(PULVER, pulver);
}
/** Eisfläche und Ufer von der Quelle bis zum Durchlass, in Stücken, damit der Kern sie den Kacheln zuordnen kann */
export function bach(g: Geo): void {
  const c = new THREE.Color();
  for (let a = 0; a < N; a += 10) {
    const pos: number[] = [], col: number[] = [], ufer = new Skin();
    for (let i = a; i < Math.min(N, a + 10); i++) {
      const s0 = (lauf.len * i) / N, s1 = (lauf.len * (i + 1)) / N;
      for (let k = 0; k < QUER; k++) {
        const u0 = (k / QUER) * 2 - 1, u1 = ((k + 1) / QUER) * 2 - 1;
        for (const [s, u] of [[s0, u0], [s0, u1], [s1, u1], [s0, u0], [s1, u1], [s1, u0]] as const) {
          pos.push(...punkt(s, u));
          eisfarbe(s, u, c);
          col.push(c.r, c.g, c.b);
        }
      }
      for (const seite of [-1, 1]) for (let k = 1; k < UFER.length; k++) {
        const [u0, h0] = UFER[k - 1]!, [u1, h1] = UFER[k]!;
        ufer.quad(punkt(s0, seite * u0, h0), punkt(s0, seite * u1, h1), punkt(s1, seite * u1, h1), punkt(s1, seite * u0, h0), [0, 1, 0], k === 3 ? SCHATTEN : WEISS, 0.5);
      }
    }
    const b = new THREE.BufferGeometry(), m: P3 = [pos[0]!, pos[1]!, pos[2]!];
    for (let i = 0; i < pos.length; i++) pos[i]! -= m[i % 3]!;
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.add(b, ...m, 1, 1, 1, 0xffffff, { snow: 0, stuff: 'metall' });
    g.stuff = 'schnee';
    ufer.into(g, 0.3);
    g.stuff = 'lack';
  }
}
/** Risse im Eis und Steine am Ufer */
export function bachNah(g: Geo): void {
  for (let s = 1.4; s < lauf.len - 1; s += 1.15) {
    const [x, y, z] = punkt(s, ((s * 0.77) % 1) - 0.5, 0), w = s * 2.3, r = 0.24;
    for (const [d, l] of [[0, 1], [2.1, 0.7], [3.6, 0.5]] as const) g.beam([x, y + 0.004, z], [x + Math.cos(w + d) * r * l, y + 0.004, z + Math.sin(w + d) * r * l], 0.005, 0xe9f3f8, DRY);
  }
  for (const [s, u, r] of [[2.6, 1.5, 0.24], [5.4, -1.5, 0.3], [9.6, 1.5, 0.32], [10.4, 1.6, 0.18], [14.8, -1.5, 0.28], [18.7, 1.5, 0.22]] as const) {
    const [x, y, z] = punkt(s, u);
    boulder(g, x, y - 0.06, z, r, Math.round(s * 10));
  }
}

/* Die Quelle ist eine umgefallene Flasche Modellwasser. Hals nach -x, Fuß halb im Hang. */
const KLEIN = 0.85, UMRISS = [[1.3, 0.1], [1.2, 0], [-0.75, 0], [-0.95, 0.12], [-1.08, 0.34], [-1.08, 0.7], [-0.95, 0.92], [-0.75, 1.04], [1.2, 1.04], [1.3, 0.94]] as const;
/** Der letzte Schwall ist auf halbem Weg hart geworden und mündet genau in den Bach. */
function schwall(): THREE.BufferGeometry {
  const [fx, fy, fz] = fuss(FLASCHE), [bx, by, bz] = punkt(0.25, 0), ziel = new THREE.Vector3(bx - fx, by - fy, bz - fz).divideScalar(KLEIN), n = 14, m = 9;
  const kurve = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.36, 0.5, 0), new THREE.Vector3(-1.56, 0.45, 0.02), new THREE.Vector3(ziel.x + 0.03, 0.2, ziel.z * 0.55), new THREE.Vector3(ziel.x, ziel.y - 0.04, ziel.z)]);
  const t = new THREE.TubeGeometry(kurve, n, 1, m), p = t.getAttribute('position'), o = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n, r = 0.15 - 0.05 * Math.sin(u * Math.PI) + 0.2 * smooth(0.72, 1, u) + Math.sin(i * 2.3) * 0.012;
    kurve.getPointAt(u, o);
    for (let k = 0; k <= m; k++) {
      q.fromBufferAttribute(p, i * (m + 1) + k).sub(o).multiplyScalar(r).add(o);
      p.setXYZ(i * (m + 1) + k, q.x, q.y, q.z);
    }
  }
  t.computeVertexNormals();
  return t.toNonIndexed();
}
export const flasche = modell('Modellwasser', { x0: -1.8, x1: 1.15, z0: -0.45, z1: 0.8, top: 0.95 }, (g) => g.at(0, 0, 0, 0, () => {
  platte(g, UMRISS, 0.62, 0xd6e4ea, 0, 0, 0, { snow: 0.9 }, 0.07);
  g.cyl(0.19, 0.19, 0.4, -1.22, 0.32, 0, 0xd6e4ea, { rz: Math.PI / 2, snow: 0.6 }, 14);
  for (const x of [-1.2, -1.31]) g.torus(0.19, 0.022, x, 0.52, 0, 0xb9ced8, { ry: Math.PI / 2, snow: 0.2 });
  g.add(schwall(), 0, 0, 0, 1, 1, 1, 0x9fc3d5, { snow: 0.05, stuff: 'metall' });
}, KLEIN), (g) => g.at(0, 0, 0, 0, () => {
  for (let i = 0; i < 4; i++) g.cone(0.022, 0.12 + (i % 3) * 0.06, -1.12 - i * 0.07, 0.22, 0.04 - (i % 2) * 0.08, 0xcfe3ef, { snow: 0, rx: Math.PI }, 5);
  // Deckel, ein Stück weiter im Schnee
  g.at(-0.35, -0.12, 0.72, 0.5, () => {
    g.cyl(0.23, 0.23, 0.24, 0, 0, 0, F.rot, { snow: 0.5 }, 14);
    for (let i = 0; i < 14; i++) g.box(0.03, 0.2, 0.02, Math.sin((i / 14) * TAU) * 0.232, 0.02, Math.cos((i / 14) * TAU) * 0.232, 0x8f241e, { ry: (i / 14) * TAU, snow: 0 });
  });
}, KLEIN), { signs: [{ text: 'MODELLWASSER\ntrocknet glasklar', w: 1.28, h: 0.53, o: { bg: '#2f6286', fg: '#f4f1e4', px: 170 }, at: [0.2, 0.46, 0.28], ry: 0 }] });

/** Steg aus zwei halben Stämmen, Geländer nur auf der Seite, auf der man schon einmal hineinfiel */
export const steg = modell('Steg', { x0: -0.5, x1: 0.5, z0: -1.3, z1: 1.2, top: 1.15 }, (g) => {
  g.stuff = 'holz';
  for (const x of [-0.26, 0.26]) g.beam([x, 0.27, -1.15], [x, 0.27, 1.15], 0.08, F.rinde);
  for (let i = 0; i < 9; i++) g.box(0.84 + (i % 3) * 0.04, 0.05, 0.22, ((i % 2) - 0.5) * 0.03, 0.34, -1.02 + i * 0.255, i % 2 ? F.brett : 0x8a6240, { snow: 0.6, ry: ((i % 3) - 1) * 0.03 });
  for (const z of [-1, 0, 1]) g.beam([0.4, 0.1, z], [0.43, 1, z], 0.035, F.rindeHell);
  g.beam([0.43, 0.98, -1.12], [0.43, 1.02, 1.12], 0.038, F.rinde);
  g.stuff = 'lack';
}, (g) => {
  for (let i = 0; i < 8; i++) g.cone(0.018, 0.07 + (i % 3) * 0.05, -0.32, 0.3, -0.5 + i * 0.14, 0xcfe3ef, { snow: 0, rx: Math.PI }, 5);
});

/** Durchlass unter dem Bahndamm, Öffnung nach +x */
export const durchlass = modell('Durchlass', { x0: -1.1, x1: 0.35, z0: -1.1, z1: 1.1, top: 1.05 }, (g) => {
  g.stuff = 'quader';
  for (const s of [-1, 1]) {
    g.box(0.34, 0.95, 0.5, 0, -0.15, s * 0.72, 0x8b857c);
    g.box(0.5, 0.42, 0.24, 0.25, -0.15, s * 0.98, 0x7d776f, { ry: s * 0.5 });
  }
  g.box(0.34, 0.24, 0.96, 0, 0.56, 0, 0x8b857c);
  g.stuff = 'lack';
  g.box(0.02, 0.62, 0.96, -0.1, -0.05, 0, F.dunkel, DRY);
  g.box(0.42, 0.09, 2.04, 0, 0.8, 0, 0x9a948a);
  g.ball(1, -0.7, 0, 0, F.schnee, { sx: 0.5, sy: 0.82, sz: 1.05, stuff: 'schnee' }, 12);
}, (g) => {
  // Keilsteine
  for (let i = 0; i < 5; i++) g.box(0.06, 0.2, 0.15, 0.17, 0.54 - Math.abs(i - 2) * 0.03, (i - 2) * 0.19, i % 2 ? 0xa39c90 : 0x8f887d, { rx: (i - 2) * 0.12 });
});
