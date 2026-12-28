import * as THREE from 'three';
import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Part, Pose, V3 } from '../../model.ts';
import { boden, rahmen } from './boden.ts';
import { DRY, F, LAGE, Netz, bogen, brocken, efeu, gerade, kette, mauer, relief, scheit, schnur, wurf, type Mauer } from './kit.ts';
import { vorrat, waesche, züngeln, type Stand } from './zustand.ts';

/** Hof im Rahmen der Ruine: Torbogen, Ringmauer, Zisterne und das Feuer, das nie ausgeht. Um das Feuer bleibt ein Umkreis von 2,2 frei: Dort gehen abends die Gäste. */
export const FEUER: V3 = [3.6, 0, 0.2];
const ZISTERNE: V3 = [-1.7, 0, 3.1];
const TOR = { x: 1.6, z: 3, r: 1.08, y: 1.75, hoch: LAGE * 8 } as const;
const TORWAND = gerade(3.75, TOR.z, -0.55, TOR.z, 0.66), OST = gerade(6.1, 2.4, 6.1, -2.2, 0.5), ECK = gerade(5.95, 2.6, 3.75, 3.1, 0.5);
const tu = (x: number): number => 3.75 - x;
/** Sitzplätze am Feuer: Winkel ab +x nach +z im Rahmen, Abstand wie in `sim/town.ts`. Dahinter führt im Abstand 2 der Weg vorbei. */
const SITZ = 1.42;
const STAEMME: readonly { readonly grad: number; readonly lang: number }[] = [{ grad: -161.5, lang: 1.5 }, { grad: -96.5, lang: 1.5 }, { grad: -47, lang: 0.8 }, { grad: 23, lang: 0.7 }];
const amFeuer = (grad: number, r: number): readonly [number, number] => [FEUER[0] + Math.cos((grad * Math.PI) / 180) * r, FEUER[2] + Math.sin((grad * Math.PI) / 180) * r];
/** Holzstoß, die Stirnseiten zum Hof */
const STOSS = { x: 0.2, z: -1.72 } as const;

const fuss = (w: ReturnType<typeof gerade>) => (u: number): number => { const [x, , z] = w.at(u, 0, 0.5); return boden(x, z) - 0.4; };
const WAENDE: readonly Mauer[] = [
  // Außenseite des Tors zeigt nach +z
  {
    at: (u, v, s, p) => TORWAND.at(u, v, 1 - s, p), u0: 0, u1: TORWAND.lang, fuss: fuss(TORWAND), stein: 0.55, keim: 13,
    krone: (u) => { const x = 3.75 - u; return x < 0 ? 1.3 : x < 0.35 ? 2.9 : x < 1 ? 4.5 : x < 2.5 ? 3.7 : x < 2.9 ? 2.9 : x < 3.3 ? 2.1 : 1.3; },
    loch: [{ u0: tu(TOR.x + TOR.r + 0.02), u1: tu(TOR.x - TOR.r - 0.02), v0: 0, v1: TOR.hoch }, { u0: tu(TOR.x + TOR.r + 0.02), u1: tu(TOR.x - TOR.r - 0.02), v0: -1, v1: 0.01 }],
  },
  { at: OST.at, u0: 0, u1: OST.lang, krone: (u) => [1.7, 1.3, 0.9, 1.3, 0.9, 0.5, 0.9][Math.min(6, Math.floor(u / 0.6))]!, fuss: fuss(OST), stein: 0.6, keim: 15 },
  { at: (u, v, s, p) => ECK.at(u, v, 1 - s, p), u0: 0, u1: ECK.lang, krone: (u) => (u < 0.7 ? 1.7 : u < 1.4 ? 0.9 : 0.5), fuss: fuss(ECK), stein: 0.58, keim: 17 },
];

const grund = (g: Geo): void => {
  for (const w of WAENDE) mauer(g, w);
  bogen(g, TOR.x, TOR.y, TOR.z, TOR.r, 0.34, 0.86, { halb: TOR.r + 0.04, hoch: TOR.hoch - TOR.y + 0.02 }, 11, 0.12);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.24 + (i % 2) * 0.1, 0.42, 0.82, TOR.x + s * (TOR.r + 0.1), i * 0.44 - 0.02, TOR.z, i % 2 ? F.werksteinDunkel : F.werkstein, { snow: 0.3 });
  feuerstelle(g);
  zisterne(g);
  // Halb eingesunken, damit man darauf sitzen kann
  for (const { grad, lang } of STAEMME) { const [x, z] = amFeuer(grad, SITZ); scheit(g, x, 0.03, z, 0.18, lang, { ry: (-grad * Math.PI) / 180, snow: 0.25 }); }
  // Unterste Lagen des Holzstoßes liegen immer
  lagen(g, 0, 3);
  rodel(g);
  // Wäscheleine vom Turm zum Tor
  kette(g, LEINE, 0.012, 0xcdb084, DRY);
};
const LEINE = schnur([-1.55, 2.55, -0.25], [0.2, 2.75, 2.68], 0.17, 8);

function feuerstelle(g: Geo): void {
  const [x, , z] = FEUER, n = new Netz(), k = 20;
  // Getaute Erde, unregelmäßig
  const rand = (i: number): V3 => { const a = ((i % k) / k) * TAU, r = 0.98 + wurf(i % k, 4) * 0.3; return [x + Math.sin(a) * r, 0.03, z + Math.cos(a) * r]; };
  for (let i = 0; i < k; i++) n.tri([x, 0.035, z], rand(i), rand(i + 1), i % 3 ? F.erde : 0x4b3f35, [x, -1, z]);
  n.in(g, DRY);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; brocken(g, x + Math.sin(a) * 0.58, 0, z + Math.cos(a) * 0.58, 0.32 + wurf(i, 8) * 0.1, i + 60); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beam([x + Math.sin(a) * 0.42, 0.06, z + Math.cos(a) * 0.42], [x - Math.sin(a) * 0.05, 0.52, z - Math.cos(a) * 0.05], 0.06, F.rinde, DRY); }
  for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.08 + (i % 4) * 0.07; g.ball(0.075, x + Math.sin(a) * r, 0.05, z + Math.cos(a) * r, F.glut, { glow: -2.2, snow: 0, sy: 0.6 }, 5); }
}

function zisterne(g: Geo): void {
  const [x, , z] = ZISTERNE, y0 = boden(x, z), R = 0.82;
  g.at(x, y0, z, 0.3, () => {
    mauer(g, { at: (u, v, s, p = 0) => { const r = s > 0.5 ? R + p : R - 0.24 - p + (s === 0.5 ? 0.12 : 0); return [Math.sin(u) * r, v, Math.cos(u) * r]; }, u0: 0, u1: TAU, krone: () => 0.75, fuss: () => -0.3, stein: TAU / 11, keim: 19, rund: true });
    // Dunkles Wasser, an einer Stelle ist das Eis aufgehackt
    g.cyl(0.6, 0.6, 0.04, 0, 0.16, 0, 0x9fc4d6, { snow: 0.25 }, 16);
    g.cyl(0.24, 0.24, 0.02, 0.12, 0.19, 0.1, 0x14283a, DRY, 9);
    for (const s of [-1, 1]) { g.box(0.12, 1.65, 0.14, s * 0.72, 0.05, 0, F.brettDunkel, { snow: 0.2 }); g.beam([s * 0.72, 0.8, 0.05], [s * 0.72, 1.5, 0], 0.04, F.brettDunkel); }
    g.beam([-0.86, 1.34, 0], [0.95, 1.34, 0], 0.05, F.brett, { snow: 0.3 });
    g.roof(1.85, 0.42, 1.15, 0, 1.68, 0, 0x6d5440); g.roof(1.78, 0.42, 1.08, 0, 1.76, 0, F.schnee);
  });
}
/** Scheite in Reihen versetzt gestapelt */
function lagen(g: Geo, von: number, bis: number): void {
  for (let j = von; j < bis; j++) for (let i = 0; i < 8 - (j % 2); i++) scheit(g, STOSS.x - 0.68 + i * 0.19 + (j % 2) * 0.095, 0.1 + j * 0.165, STOSS.z, 0.088 + wurf(i, j) * 0.012, 0.52, { snow: j > 3 ? 0.4 : 0.1 });
}
/** Rodel, ans Tor gelehnt. Gehört er dem Bewohner oder den Kindern? */
function rodel(g: Geo): void {
  g.at(3.15, boden(3.15, 3.6), 3.72, 0.1, () => {
    for (const s of [-1, 1]) { g.beam([s * 0.19, 0, 0.12], [s * 0.19, 1.1, -0.26], 0.026, F.eisen, DRY); g.beam([s * 0.19, 1.1, -0.26], [s * 0.19, 1.3, -0.12], 0.026, F.eisen, DRY); for (const t of [0.25, 0.75]) g.beam([s * 0.19, 1.1 * t, 0.12 - 0.38 * t], [s * 0.17, 1.1 * t + 0.05, 0.3 - 0.38 * t], 0.022, F.brettHell, DRY); }
    for (let i = 0; i < 4; i++) g.box(0.095, 1.08, 0.03, -0.165 + i * 0.11, 0.05, 0.12, i % 3 ? F.brettHell : F.rot, { rx: -0.33, snow: 0.15 });
  });
}

/** Zweig mit rotem Band am Start der beiden Rodelspuren, Lage in Tischkoordinaten wie `SLEDS` in `view/winter/town.ts` */
const STARTS: readonly (readonly [number, number])[] = [[-75.4, -25.7], [-87.2, -28.1]];

const nah = (g: Geo): void => {
  const [fx, , fz] = FEUER;
  for (const w of WAENDE) relief(g, w);
  // Stockbrot, einer der Stöcke lehnt noch am Stamm
  for (const [a, b, h] of [[0.26, 1.02, 0.95], [0.61, 1.05, 0.9], [1.78, 1.06, 0.92]] as const) {
    const o: V3 = [fx + Math.sin(a) * b, 0.03, fz + Math.cos(a) * b], q: V3 = [fx + Math.sin(a) * 0.22, h, fz + Math.cos(a) * 0.22];
    g.beam(o, q, 0.014, F.brettHell, DRY);
    for (let i = 0; i < 4; i++) { const t = 0.8 + i * 0.05; g.ball(0.052, o[0] + (q[0] - o[0]) * t, o[1] + (q[1] - o[1]) * t, o[2] + (q[2] - o[2]) * t, i % 2 ? 0xd9a25a : 0xc98a45, DRY, 6); }
  }
  // Ein Kissen auf einem der drei Stämme, daneben eine Blechkanne
  const [kx, kz] = amFeuer(-47, SITZ);
  g.ball(0.2, kx, 0.22, kz, F.blau, { snow: 0, sy: 0.22 }, 10);
  g.cyl(0.075, 0.09, 0.2, 2.95, 0.03, 0.72, 0x9aa3a8, DRY, 10); g.cone(0.07, 0.05, 2.95, 0.23, 0.72, 0x9aa3a8, DRY, 10); g.beam([3.02, 0.12, 0.72], [3.12, 0.22, 0.7], 0.015, 0x9aa3a8, DRY); g.torus(0.07, 0.01, 2.95, 0.25, 0.72, F.eisen, DRY);
  // Hackklotz mit Axt und frischen Spänen
  g.cyl(0.24, 0.27, 0.42, 1.15, 0, -0.75, F.rinde, DRY, 10); g.cyl(0.225, 0.225, 0.012, 1.15, 0.42, -0.75, F.schnitt, DRY, 10);
  g.beam([1.1, 0.5, -0.75], [0.65, 0.92, -0.65], 0.022, F.brettHell, DRY); g.box(0.24, 0.17, 0.035, 1.13, 0.41, -0.75, 0xaab2b7, { rz: 0.75, snow: 0, ry: -0.2 });
  for (let i = 0; i < 16; i++) { const a = wurf(i, 111) * TAU, r = 0.32 + wurf(i, 112) * 0.42; g.box(0.09, 0.012, 0.035, 1.15 + Math.sin(a) * r, 0.03, -0.75 + Math.cos(a) * r, i % 2 ? F.schnitt : 0xe3bd86, { ry: a * 3, snow: 0 }); }
  // Zisterne: Seil, Kurbel, Eimer auf dem Rand, Schöpfkelle
  g.at(ZISTERNE[0], boden(ZISTERNE[0], ZISTERNE[2]), ZISTERNE[2], 0.3, () => {
    for (let i = 0; i < 7; i++) g.torus(0.06, 0.014, -0.16 + i * 0.045, 1.34, 0, 0xcdb084, { ry: Math.PI / 2, snow: 0 });
    g.beam([0.95, 1.34, 0], [0.95, 1.1, 0.12], 0.02, F.eisen, DRY); g.beam([0.93, 1.1, 0.12], [1.1, 1.1, 0.12], 0.025, F.brettHell, DRY);
    g.cyl(0.15, 0.12, 0.25, 0.02, 0.84, 0.68, F.brettHell, DRY, 12); for (const y of [0.88, 1.02]) g.cyl(0.149, 0.146, 0.025, 0.02, y, 0.68, F.eisen, DRY, 12); g.cyl(0.128, 0.128, 0.01, 0.02, 1.075, 0.68, 0x2c4a60, DRY, 12);
    kette(g, [[-0.02, 1.3, 0.04], [0, 1.24, 0.35], [0.02, 1.22, 0.6]], 0.012, 0xcdb084, DRY); g.torus(0.14, 0.01, 0.02, 1.1, 0.68, F.eisen, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.cone(0.022, -(0.1 + wurf(i, s + 7) * 0.2), -0.7 + i * 0.44, 1.72, s * 0.55, 0xcfe6f2, DRY, 5);
  });
  spur(g);
  // Efeu und Eis am Tor, Haken der Wäscheleine
  efeu(g, (u, v, s, p) => TORWAND.at(u, v, 1 - s, p), (r) => { const v = r(0) * 4, u = 3.7 + (r(1) - 0.5) * 0.9 - v * 0.09; return u < TORWAND.lang && v < (3.75 - u < 0.05 ? 1.3 : 3) ? [u, v] : null; }, 210, 0.18, 33);
  for (let i = 0; i < 7; i++) { const a = 0.7 + i * 0.28; g.cone(0.03, -(0.12 + wurf(i, 141) * 0.28), TOR.x + Math.cos(a) * TOR.r, TOR.y + Math.sin(a) * TOR.r + 0.02, TOR.z + 0.44, 0xcfe6f2, DRY, 5); }
  // Gestürzte Steine und Schneewehen vor den Mauern
  for (let i = 0; i < 22; i++) { const l = i < 9, x = l ? -0.85 + wurf(i, 121) * 0.7 : 3.4 + wurf(i, 121) * 3, z = l ? 2.4 + wurf(i, 122) * 1.4 : 3.15 + wurf(i, 122) * 0.75 - (x - 3.4) * 0.12; brocken(g, x, boden(x, z) - 0.05, z, 0.22 + wurf(i, 123) * 0.36, i + 500); }
  for (const [x, z] of STARTS) {
    const [a, b] = rahmen(x, z), y = boden(a, b);
    g.beam([a, y - 0.2, b], [a + 0.05, y + 1.15, b], 0.025, F.rinde, { snow: 0.2 }); g.beam([a + 0.03, y + 0.75, b], [a + 0.22, y + 1, b + 0.05], 0.014, F.rinde, DRY);
    g.box(0.36, 0.09, 0.012, a + 0.21, y + 0.98, b, F.rot, { rz: -0.35, ry: 0.4, snow: 0 }); g.box(0.28, 0.09, 0.012, a + 0.16, y + 0.9, b + 0.05, F.rot, { rz: -0.8, ry: 0.1, snow: 0 }); g.torus(0.035, 0.018, a + 0.05, y + 1.04, b, F.rot, { rx: Math.PI / 2, snow: 0 });
  }
};

/** Fußspur vom Feuer quer über den Hof. Sie endet an der Turmmauer, wo keine Tür ist, und nirgends führt eine zurück. */
const SPUR: readonly (readonly [number, number])[] = [[1.25, 0.85], [0.5, 1.35], [-0.6, 1.6], [-1.7, 1.5], [-2.35, 1.12]];
function spur(g: Geo): void {
  const n = new Netz();
  let rest = 0, k = 0;
  for (let i = 1; i < SPUR.length; i++) {
    const [ax, az] = SPUR[i - 1]!, [bx, bz] = SPUR[i]!, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; rest < l; rest += 0.36, k++) {
      const s = k % 2 ? 0.08 : -0.08, x = ax + dx * rest - dz * s, z = az + dz * rest + dx * s;
      const p = (q: number, v: number): V3 => { const a = x + dx * v - dz * q, b = z + dz * v + dx * q; return [a, boden(a, b) + 0.025, b]; };
      n.viereck(p(-0.045, -0.12), p(0.045, -0.12), p(0.06, 0.03), p(-0.06, 0.03), 0x91a3c0, [x, -9, z]); n.viereck(p(-0.06, 0.03), p(0.06, 0.03), p(0.035, 0.13), p(-0.035, 0.13), 0xa5b5cf, [x, -9, z]);
    }
    rest -= l;
  }
  n.in(g, DRY);
}

/** Umriss einer Flammenzunge über ihre Höhe: Anteil der Höhe, der Breite */
const ZUNGE = [[0, 0.5], [0.09, 0.84], [0.2, 1], [0.33, 0.96], [0.47, 0.78], [0.61, 0.56], [0.74, 0.36], [0.86, 0.19], [0.95, 0.07], [1, 0]] as const;
/** Farbe von der Glut bis zur Spitze, linear. Jede Ecke trägt ihre eigene, so bleibt der Verlauf auch von ganz nah weich. */
const GLUT_BIS_SPITZE = [[0, 1, 0.34, 0.05], [0.16, 1, 0.42, 0.075], [0.4, 0.98, 0.21, 0.02], [0.68, 0.82, 0.085, 0.006], [1, 0.5, 0.022, 0.002]] as const;
const farbeBei = (v: number): V3 => {
  const i = Math.max(1, GLUT_BIS_SPITZE.findIndex((q) => q[0] >= v)), a = GLUT_BIS_SPITZE[i - 1]!, b = GLUT_BIS_SPITZE[i]!, t = (v - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
};
/** Drei geschwungene Zungen, jede etwas röter als die vorige, damit sie sich voneinander abheben. Sie stehen in Höhe 1 und werden je Stelle gestreckt. */
const zunge = (k: number) => (g: Geo): void => {
  const SEG = 9, pos: number[] = [], col: number[] = [], index: number[] = [];
  for (const [v, w] of ZUNGE) {
    const s = v * v, mx = 0.11 * s * Math.sin(v * 4.2 + k * 2.1), mz = 0.11 * s * Math.cos(v * 3.6 + k * 1.3), c = farbeBei(Math.min(1, v + k * 0.13));
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * TAU + v * 1.1, r = 0.17 * w * (1 + 0.16 * Math.sin(a * 2 + k));
      pos.push(mx + Math.sin(a) * r, v, mz + Math.cos(a) * r);
      col.push(...c);
    }
  }
  for (let j = 0; j < ZUNGE.length - 1; j++) for (let i = 0; i < SEG; i++) { const a = j * SEG + i, b = j * SEG + ((i + 1) % SEG); index.push(a, b, b + SEG, a, b + SEG, a + SEG); }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  f.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  f.setIndex(index);
  f.computeVertexNormals();
  g.add(f.toNonIndexed(), 0, 0, 0, 1, 1, 1, 0xffffff, { glow: -1.5, snow: 0 });
};
const FORMEN = [0, 1, 2].map(zunge);
/** Stelle um die Mitte des Feuers: Winkel, Abstand, Höhe, Breite */
const ZUNGEN = [[0, 0, 1.12, 1.05], [0.5, 0.15, 0.82, 0.9], [1.75, 0.17, 0.62, 0.95], [2.9, 0.15, 0.9, 0.85], [4.1, 0.18, 0.56, 1], [5.3, 0.16, 0.74, 0.9]] as const;
const FARBE = [[F.rot, F.creme], [F.blau, F.senf], [0x4f7a56, F.rot]] as const;
/** Socken und ein Hemd; `t` ist die Wäsche des Tages */
const leine = (t: number) => (g: Geo): void => {
  const [a, b] = FARBE[t]!, mitte = LEINE[4]!, dreh = Math.atan2(LEINE[8]![0] - LEINE[0]![0], LEINE[8]![2] - LEINE[0]![2]) - Math.PI / 2;
  const socke = (i: number, c: number, d: number): void => {
    const p = LEINE[i]!;
    g.at(p[0] - mitte[0], p[1] - mitte[1], p[2] - mitte[2], dreh, () => {
      for (let k = 0; k < 4; k++) g.box(0.13, 0.085, 0.05, 0, -0.085 * (k + 1), 0, k % 2 ? d : c, DRY);
      g.box(0.21, 0.1, 0.055, 0.05, -0.42, 0, c, DRY); g.box(0.07, 0.104, 0.059, 0.15, -0.422, 0, d, DRY);
      g.box(0.025, 0.09, 0.075, 0, -0.03, 0, F.brettHell, DRY);
    });
  };
  // Immer eine einzelne Socke mehr
  socke(2, a, b); socke(3, a, b); socke(t === 1 ? 7 : 6, b, a);
  if (t === 1) g.at(LEINE[5]![0] - mitte[0], LEINE[5]![1] - mitte[1], LEINE[5]![2] - mitte[2], dreh, () => {
    g.box(0.46, 0.55, 0.045, 0, -0.56, 0, F.creme, DRY); for (const s of [-1, 1]) g.box(0.15, 0.42, 0.045, s * 0.29, -0.46, 0, F.creme, { rz: s * 0.24, snow: 0 }); for (let i = 0; i < 3; i++) g.box(0.03, 0.03, 0.055, 0, -0.18 - i * 0.14, 0, F.rot, DRY);
  });
};
const teile: Part[] = [
  ...ZUNGEN.map(([w, r], i): Part => ({ name: `flamme${i}`, at: [FEUER[0] + Math.sin(w) * r, 0.05, FEUER[2] + Math.cos(w) * r], draw: FORMEN[i % 3]! })),
  { name: 'stoß1', at: [0, 0, 0], draw: (g) => lagen(g, 3, 5) },
  { name: 'stoß2', at: [0, 0, 0], draw: (g) => lagen(g, 5, 7) },
  ...[0, 1, 2].map((t): Part => ({ name: `wäsche${t}`, at: LEINE[4]!, draw: leine(t) })),
];
const stellung = (s: Stand): Record<string, Pose> => {
  const v = vorrat(s.stunde), w = waesche(s.tag, s.stunde);
  return {
    // Außen neigen sich die Zungen zur Mitte. Jede wiegt und streckt sich für sich, unten bleiben sie stehen.
    ...Object.fromEntries(ZUNGEN.map(([w, r, h, b], i) => {
      const z = züngeln(s.zeit, i * 1.7, s.ruhig), wiegt = s.ruhig ? 0.02 : 0.07, neigt = r * 1.1;
      return [`flamme${i}`, { ry: i * 2.2, sx: b * (1.5 - 0.5 * z), sz: b * (1.5 - 0.5 * z), sy: h * z,
        rx: -Math.cos(w) * neigt + wiegt * Math.sin(s.zeit * (s.ruhig ? 0.7 : 2.1) + i * 1.9), rz: Math.sin(w) * neigt + wiegt * Math.cos(s.zeit * (s.ruhig ? 0.6 : 1.7) + i * 2.7) }];
    })),
    'stoß1': { show: v > 0 }, 'stoß2': { show: v > 1 },
    ...Object.fromEntries([0, 1, 2].map((t) => [`wäsche${t}`, { show: w === t, rx: 0.02 * Math.sin(s.zeit * 1.3) }])),
  };
};

export const hof: Model<Stand> = {
  name: 'hof',
  area: { x0: -9.1, x1: 7.2, z0: -2.4, z1: 9.1, top: 5.4 },
  base: grund, detail: nah, parts: teile, pose: stellung, lamps: [], windows: [], signs: [], smokes: [],
};
