import * as THREE from 'three';
import { TAU, lerp, makeRng } from '../../core/math.ts';
import type { Geo } from '../../view/geo.ts';
import type { TreeKind } from '../../world/table/forest.ts';
import { C, WARE, lathe, type P2 } from './kit.ts';

/** Baum in drei Feinheiten, 0 nah. Fuß bei y = 0. Deckt sich mit `TreeShape` des Regionsvertrags. */
export type TreeShape = (g: Geo, level: 0 | 1 | 2) => void;

/* ----------------------------------------------------- Flaschenbürsten-Tanne */
const TOP = 4.7, FOOT = 0.68;
/** Mittlerer Umriss der Bürste; alle Stufen richten sich danach, damit beim Wechsel nichts springt. */
const radius = (t: number): number => 1.2 * (1 - t) ** 0.85 + 0.05;
const GREEN = new THREE.Color(0x2a6350), DEEP = new THREE.Color(0x12332b), FROST = new THREE.Color(0xd3e2ea);

/** Borstenwendel: ein gezackter Kragen, der sich dicht an dicht um den Draht hinaufschraubt. */
function bristles(turns: number, teeth: number, tipR: number, dentR: number, jitter: number): THREE.BufferGeometry {
  const rng = makeRng(5), pos: number[] = [], nor: number[] = [], col: number[] = [];
  const n = turns * teeth * 2, pitch = (TOP - FOOT) / turns;
  const edge = Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n, a = (k / (teeth * 2)) * TAU, r = radius(t) * ((k % 2 ? tipR : dentR) + (rng() - 0.5) * jitter);
    return { p: [Math.cos(a) * r, lerp(FOOT, TOP - 0.16, t) - (k % 2 ? 0.05 : 0) + (rng() - 0.5) * jitter * 0.7, Math.sin(a) * r] as const, c: k % 2 ? new THREE.Color().copy(GREEN).lerp(FROST, 0.42 + rng() * 0.38) : new THREE.Color().copy(GREEN).lerp(DEEP, 0.35) };
  });
  const put = (p: readonly number[], a: number, c: THREE.Color) => {
    pos.push(...p);
    nor.push(Math.cos(a) * 0.72, 0.69, Math.sin(a) * 0.72);
    col.push(c.r, c.g, c.b);
  };
  for (let k = 0; k < n; k++) {
    const A = edge[k]!, B = edge[k + 1]!, a = ((k + 0.5) / (teeth * 2)) * TAU, y = Math.min((A.p[1] + B.p[1]) / 2 + pitch * 1.9, TOP);
    put([0, y, 0], a, DEEP), put(B.p, a + 0.1, B.c), put(A.p, a - 0.1, A.c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Zwei verdrillte Drähte, vereinfacht als gewundene Vierkantstange */
function wire(y0: number, y1: number, r: number, steps: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = (k: number, c: number) => {
    const a = k * 0.95 + (c * TAU) / 4, w = c % 2 ? r * 0.55 : r;
    return [Math.cos(a) * w, lerp(y0, y1, k / steps), Math.sin(a) * w];
  };
  for (let k = 0; k < steps; k++) for (let c = 0; c < 4; c++) pos.push(...at(k, c), ...at(k + 1, c), ...at(k + 1, c + 1), ...at(k, c), ...at(k + 1, c + 1), ...at(k, c + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Drahtseele, Borstenwendel und Holzfuß wie aus dem Bastelladen; 4,7 hoch */
export const flaschenbuerste: TreeShape = (g, level) => {
  const s = { snow: 0.1 };
  if (level === 2) {
    g.cone(radius(0) * 1.03, TOP - FOOT + 0.05, 0, FOOT - 0.05, 0, 0x8ca5a1, s, 6);
    g.box(0.5, 0.75, 0.5, 0, -0.35, 0, C.brett);
    return;
  }
  const near = level === 0;
  // Dunkler Kern, damit man von unten nicht hindurchsieht
  g.cone(radius(0) * 0.8, TOP - FOOT - 0.4, 0, FOOT + 0.1, 0, 0x163a31, { snow: 0 }, 6);
  g.add(near ? bristles(12, 12, 1.12, 0.84, 0.24) : bristles(6, 6, 1.14, 0.88, 0.12), 0, 0, 0, 1, 1, 1, 0xffffff, s);
  g.cyl(0.4, 0.46, 0.5, 0, -0.25, 0, C.brett, {}, near ? 7 : 5);
  if (near) {
    g.add(wire(0.2, 1, 0.11, 5), 0, 0, 0, 1, 1, 1, C.stahl, { snow: 0 });
    g.add(wire(TOP - 0.3, TOP + 0.22, 0.045, 3), 0, 0, 0, 1, 1, 1, C.stahl, { snow: 0 });
  } else g.box(0.13, 0.7, 0.13, 0, 0.2, 0, C.stahl, { snow: 0 });
};

/* ------------------------------------------------------------ Streichholzstamm */
export const STAMM = { height: 7.6, width: 0.46 } as const;
const HEAD: readonly P2[] = [[0.23, -0.62], [0.35, -0.42], [0.43, -0.08], [0.41, 0.22], [0.27, 0.48], [0, 0.6]];

/** Hoher Vierkantstamm mit rotem Kopf; 7,6 hoch. `cap` setzt dem Kopf eine Wollmütze auf: Vorsicht ist Vorsicht. */
export function streichholz(g: Geo, level: 0 | 1 | 2, cap = false): void {
  const w = STAMM.width, y = STAMM.height - 0.6;
  g.box(w, y, w, 0, -0.35, 0, C.span, { snow: 0.1 });
  if (level === 2) {
    g.add(lathe([[0.23, -0.62], [0.46, cap ? 0.1 : -0.02], [0, cap ? 0.2 : 0.62]], 4), 0, y, 0, 1, 1, 1, C.kopf, { snow: 0.25 });
    if (cap) g.add(lathe([[0.48, 0.04], [0.34, 0.6], [0, 0.98]], 4), 0, y, 0, 1, 1, 1, WARE.papier, { snow: 0.3 });
    return;
  }
  const near = level === 0;
  g.add(lathe(near ? HEAD : [HEAD[0]!, HEAD[2]!, HEAD[3]!, HEAD[4]!, HEAD[5]!], near && !cap ? 12 : 7), 0, y, 0, 1, 1, 1, C.kopf, { snow: 0.25 });
  if (near) {
    // Der Tauchrand läuft in Nasen herunter, im Holz bleiben Maserung und Kerben.
    for (let i = 0; i < 4; i++) g.box(0.17, 0.34 + (i % 3) * 0.12, 0.05, Math.sin((i * TAU) / 4) * (w / 2), y - 0.86 - (i % 3) * 0.1, Math.cos((i * TAU) / 4) * (w / 2), C.kopf, { snow: 0, ry: (i * TAU) / 4 });
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 4, u = ((i * 0.37) % 1) * 0.24 - 0.12;
      g.box(0.035, 1.1 + (i % 3) * 0.5, 0.02, Math.sin(a) * (w / 2) + Math.cos(a) * u, 0.5 + ((i * 1.7) % 3.6), Math.cos(a) * (w / 2) - Math.sin(a) * u, C.spanDunkel, { snow: 0, ry: a });
    }
  }
  if (cap) mütze(g, WARE.papier, near);
}
/** Wollmütze auf dem Kopf eines Streichholzes */
export function mütze(g: Geo, farbe: number, near: boolean): void {
  const y = STAMM.height - 0.6, seg = near ? 8 : 5;
  g.add(lathe([[0.47, -0.1], [0.51, 0.06], [0.46, 0.22]], seg), 0, y, 0, 1, 1, 1, WARE.mehl, { snow: 0.2 });
  g.add(lathe([[0.46, 0.2], [0.38, 0.5], [0, 0.78]], seg), 0, y, 0, 1, 1, 1, farbe, { snow: 0.3 });
  g.ball(0.17, 0, y + 0.86, 0, WARE.mehl, { snow: 0.4 }, near ? 6 : 4);
}
/** Der rote Kopf, eine Spur größer: Legt sich glühend über den echten. */
export const glut = (g: Geo): void => void g.add(lathe(HEAD.map(([r, y]) => [r * 1.2, y * 1.08] as const), 9), 0, STAMM.height - 0.6, 0, 1, 1, 1, 0xff6a1c, { snow: 0, glow: -2.6 });
/** Kleine, runde Flamme mit hellem Kern. Außen dunkler, damit sie auch vor Schnee zu sehen ist */
export function flamme(g: Geo): void {
  const y = STAMM.height - 0.6;
  g.add(lathe([[0.3, 0.1], [0.62, 0.5], [0.52, 0.95], [0.26, 1.5], [0, 2.1]], 7), 0, y, 0, 1, 1, 1, 0xff6a10, { snow: 0, glow: -2.4 });
}
export function kern(g: Geo): void {
  const y = STAMM.height - 0.6;
  g.add(lathe([[0.2, 0.0], [0.42, 0.42], [0.32, 0.8], [0, 1.35]], 7), 0, y, 0, 1, 1, 1, 0xffd040, { snow: 0, glow: -4 });
}

/** Formen zu den Arten, die `plantTable` in diesem Wald setzt */
export const trees: Readonly<Record<Extract<TreeKind, 'flaschenbuerste' | 'streichholz' | 'muetzenholz'>, TreeShape>> = { flaschenbuerste, streichholz: (g, l) => streichholz(g, l), muetzenholz: (g, l) => streichholz(g, l, true) };
