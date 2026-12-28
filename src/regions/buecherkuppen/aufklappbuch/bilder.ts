import type { Geo, Opt } from '../../../view/geo.ts';
import type { Part, Pose } from '../../model.ts';
import { platte, type P2 } from '../bibliothek/kit.ts';
import { BILDER, seite } from './masse.ts';
import { aufrecht, type Bild } from './zustand.ts';

/**
 * Aufklappbilder: je drei Karten hintereinander, jede an ihrer eigenen Falz. Flach liegen sie nach hinten auf der Seite,
 * die hinterste zuunterst. Fuß der Karte bei y = 0, bedruckte Seite nach +z.
 */
const DRY: Opt = { snow: 0 }, DICK = 0.1;
const P = { creme: 0xf4ead0, stein: 0xc9bfae, dach: 0xb8433a, gold: 0xe2b75a, blau: 0x3f78b8, blauTief: 0x2d5a92, holz: 0x9c6a3c, holzTief: 0x70462a, tor: 0x4a3020, gruen: 0x4f9a5c, gruenTief: 0x357347, bauch: 0xf0d58a, rot: 0xd0473a, dunkel: 0x2b2622 } as const;
const druck = (g: Geo, p: readonly P2[], farbe: number, lage = 1): void => platte(g, p, DICK + (lage - 1) * 0.035, 0.035, farbe, DRY);
const karte = (g: Geo, p: readonly P2[], farbe: number): void => platte(g, p, 0, DICK, farbe, DRY);
/** Steckt hinter einer anderen Karte: beidseits 5 mm dünner, damit sich die Flächen nicht streiten */
const einlage = (g: Geo, p: readonly P2[], farbe: number): void => platte(g, p, 0.005, DICK - 0.01, farbe, DRY);
const eck = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const kreis = (x: number, y: number, r: number, n = 12, ry = r): P2[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * ry]);
/** Mauer mit `n` Zinnen */
function mauer(x0: number, x1: number, h: number, n: number, zahn = 0.55): P2[] {
  const out: P2[] = [[x0, 0], [x1, 0]], b = (x1 - x0) / (2 * n - 1);
  for (let i = 0; i < n; i++) {
    const r = x1 - i * 2 * b, l = r - b;
    out.push([r, h + zahn], [l, h + zahn]);
    if (i < n - 1) out.push([l, h], [l - b, h]);
  }
  return out;
}
/** Turm mit Spitzdach, `b` ist die halbe Breite */
function turm(g: Geo, x: number, b: number, h: number, spitz: number): void {
  const dach: P2[] = [[x + b + 0.3, h], [x, h + spitz], [x - b - 0.3, h]];
  karte(g, [[x - b, 0], [x + b, 0], [x + b, h], ...dach, [x - b, h]], P.creme);
  druck(g, dach, P.dach);
  druck(g, eck(x - b, h - 0.35, x + b, h - 0.1), P.stein);
}
const bogenfenster = (x: number, y: number, w = 0.42): P2[] => [[x - w, y], [x + w, y], [x + w, y + 0.75], [x + w * 0.6, y + 1.1], [x, y + 1.22], [x - w * 0.6, y + 1.1], [x - w, y + 0.75]];
const wellen = (von: number, bis: number, h: number, n: number): P2[] => {
  const out: P2[] = [[von, 0], [bis, 0]], b = (bis - von) / n;
  for (let i = 0; i < n; i++) { const x = bis - i * b; out.push([x, h * 0.55], [x - b * 0.3, h * 0.7], [x - b * 0.55, h], [x - b * 0.85, h * 0.8]); }
  return [...out, [von, h * 0.55]];
};

type Karte = { readonly v: number; readonly draw: (g: Geo) => void; /** Fenster, die leuchten, solange vorgelesen wird */ readonly licht?: readonly P2[] };
const fenster = (g: Geo, l: readonly P2[]): void => { for (const [x, y] of l) druck(g, bogenfenster(x, y), P.dunkel, 1.15); };
const MITTE: readonly P2[] = [[-2.9, 4.4], [2.9, 4.4]], HINTEN: readonly P2[] = [[0, 6], [-1.2, 4.3], [1.2, 4.3]];
const burg: readonly Karte[] = [
  { v: -3.2, draw: (g) => {
    karte(g, mauer(-5, 5, 3, 8), P.creme);
    for (const [x, y] of [[-4.2, 0.5], [-3.2, 1.4], [-4, 2.2], [3.1, 0.6], [4.1, 1.5], [3.2, 2.3], [-2.3, 0.4], [2.2, 1.6]] as const) druck(g, eck(x - 0.4, y, x + 0.4, y + 0.32), P.stein);
    druck(g, [[-1.15, 0], [1.15, 0], [1.15, 1.4], [0.8, 2.1], [0, 2.45], [-0.8, 2.1], [-1.15, 1.4]], P.tor);
    for (const x of [-0.7, 0, 0.7]) druck(g, eck(x - 0.06, 0, x + 0.06, 2), P.gold, 2);
  } },
  { v: -5.8, licht: MITTE, draw: (g) => {
    karte(g, mauer(-2, 2, 3.9, 4), P.creme);
    for (const s of [-1, 1]) turm(g, s * 2.9, 1.05, 6.2, 2.2);
    fenster(g, MITTE);
  } },
  { v: -8.2, licht: HINTEN, draw: (g) => {
    turm(g, 0, 1.9, 7.4, 0.9);
    einlage(g, eck(-0.05, 8.2, 0.05, 8.7), P.dunkel);
    druck(g, [[0.05, 8.1], [1.2, 8.4], [0.05, 8.7]], P.blau, 1.15);
    fenster(g, HINTEN);
  } },
];
const schiff: readonly Karte[] = [
  { v: -3.2, draw: (g) => {
    karte(g, wellen(-3.4, 3.4, 1.5, 5), P.blau);
    for (const x of [-2.2, 0.2, 2.1]) druck(g, eck(x - 0.5, 0.45, x + 0.5, 0.57), P.creme);
  } },
  { v: -5, draw: (g) => {
    karte(g, [[-2.1, 0], [2, 0], [3.1, 2.6], [1.8, 2.3], [-1.6, 2.3], [-2.9, 3]], P.holz);
    druck(g, [[-2.5, 1.75], [2.6, 1.55], [2.75, 1.95], [-2.6, 2.15]], P.gold);
    for (const x of [-1.3, 0, 1.3]) druck(g, kreis(x, 1.05, 0.3, 10), P.dunkel);
    karte(g, eck(-0.12, 2.3, 0.12, 8.3), P.holzTief);
    karte(g, [[0.12, 3], [2.7, 3.1], [2.9, 4.6], [2.3, 5.6], [0.12, 5.7]], P.creme);
    druck(g, [[0.12, 3.95], [2.82, 4], [2.88, 4.6], [0.12, 4.65]], P.rot);
    karte(g, [[0.12, 5.9], [1.9, 6], [1.6, 7.3], [0.12, 7.6]], P.creme);
    karte(g, [[-0.12, 3], [-0.12, 7.2], [-2.6, 3.2]], P.creme);
    druck(g, [[-0.12, 7.7], [-0.12, 8.3], [-1.3, 8]], P.rot);
  } },
  { v: -7.2, draw: (g) => {
    karte(g, wellen(-3.4, 3.4, 2.2, 4), P.blauTief);
    einlage(g, [[2, 1.4], [2.4, 1.4], [2.4, 5.6], [2, 5.6]], P.creme);
    karte(g, kreis(2.2, 6.4, 0.95, 14), P.gold);
  } },
];
const drache: readonly Karte[] = [
  { v: -3.2, draw: (g) => {
    karte(g, [[-2.6, 0], [3.6, 0], [4.4, 1], [4.5, 2.3], [5.2, 2.5], [4.3, 3.4], [3.4, 2.6], [3.9, 2.3], [3.5, 1.4], [2.4, 1.2], [-2, 1.2]], P.gruen);
    for (const x of [-1.8, 1.4]) {
      druck(g, kreis(x, 0.55, 0.75, 12, 0.5), P.gruenTief);
      for (const k of [-0.4, 0, 0.4]) druck(g, [[x + k - 0.13, 0.08], [x + k + 0.13, 0.08], [x + k, 0.45]], P.creme, 2);
    }
  } },
  { v: -5.2, draw: (g) => {
    karte(g, [[-2.2, 0], [2.6, 0], [3, 1.8], [2.2, 3.4], [0.6, 4.2], [-0.3, 5.2], [-0.2, 6.2], [0.3, 6.9], [0.1, 7.9], [-0.7, 7.5], [-1.1, 7.7], [-1.4, 8.3], [-1.9, 7.6], [-3.2, 7], [-3.9, 6.3], [-3.8, 5.7], [-2.5, 5.6], [-2, 5.2], [-2.5, 3.6], [-2.8, 1.8]], P.gruen);
    druck(g, [[-1.9, 0], [0.6, 0], [0.7, 1.8], [-0.4, 3.4], [-1.4, 4.7], [-1.9, 3.4], [-2.2, 1.8]], P.bauch);
    druck(g, kreis(-1.5, 6.9, 0.46, 12), P.creme);
    druck(g, kreis(-1.6, 6.85, 0.2, 8), P.dunkel, 2);
    druck(g, kreis(-3.4, 6.45, 0.12, 6), P.dunkel);
    druck(g, [[-3.6, 5.95], [-2.6, 5.85], [-1.7, 6.2], [-2.6, 6.05]], P.dunkel);
    for (const [x, y] of [[0.35, 6.4], [0, 5.3], [1.1, 4], [2.3, 3.2], [2.95, 2]] as const) einlage(g, [[x - 0.35, y - 0.2], [x + 0.3, y - 0.4], [x + 0.55, y + 0.6]], P.rot);
  } },
  { v: -7.6, draw: (g) => {
    for (const s of [-1, 1]) {
      const an = (l: readonly P2[]) => l.map(([x, y]): P2 => [0.6 + s * x, y]);
      karte(g, an([[0.3, 2.2], [2, 2.8], [2.9, 2.2], [3.7, 3.5], [4.5, 3.4], [4, 6.6], [2.2, 7.4], [0.6, 5]]), P.gruenTief);
      druck(g, an([[0.8, 3], [2, 3.4], [3.2, 4.2], [3.5, 6.1], [2.2, 6.7]]), P.bauch);
    }
  } },
];
const KARTEN: Readonly<Record<(typeof BILDER)[number]['name'], readonly Karte[]>> = { schiff, burg, drache };
/** Die Seite steigt unter dem Bild an, die Karten neigen sich mit. */
const NEIGUNG = BILDER.map(({ u }) => Math.atan2(seite(u + 3) - seite(u - 3), 6));

const kartenTeile: readonly Part[] = BILDER.flatMap(({ name, u }) => KARTEN[name].flatMap(({ v, draw, licht }, i): Part[] => [
  { name: `${name}${i}`, at: [u, seite(u) + 0.2 - i * 0.03, v], draw },
  ...(licht ? [{ name: `${name}${i}licht`, parent: `${name}${i}`, at: [0, 0, 0] as const, draw: (g: Geo) => { for (const [x, y] of licht) platte(g, bogenfenster(x, y), DICK + 0.05, 0.03, 0xffc35a, { snow: 0, glow: 1.7 }); } }] : []),
]));
/** Der Drache zwinkert, kaum dass er steht, und schnaubt drei Wölkchen aus Papier. Solange er steht, tut er es alle `PAUSE` Sekunden wieder. */
const PAUSE = 11, WOLKEN = [0, 0.45, 0.9] as const;
const LEBT: readonly Part[] = [
  { name: 'lid', parent: 'drache1', at: [-1.5, 6.9, 0], draw: (g) => {
    druck(g, kreis(0, 0, 0.5, 12), P.gruenTief, 3);
    druck(g, [[-0.42, -0.1], [0, -0.24], [0.42, -0.1], [0, -0.12]], P.dunkel, 4);
  } },
  ...WOLKEN.map((_, i): Part => ({ name: `wolke${i}`, parent: 'drache1', at: [-4, 6.6, 0.1], draw: (g) => {
    for (const [x, y, r] of [[0, 0, 0.62], [-0.6, 0.12, 0.48], [0.55, 0.1, 0.42], [-0.05, 0.45, 0.5]] as const) karte(g, kreis(x, y, r, 10), i % 2 ? P.creme : P.stein);
  } })),
];
function lebt({ auf, seit }: Bild, zeit: number): Record<string, Pose> {
  const t = auf && zeit - seit > 1.4 ? (zeit - seit - 1.4) % PAUSE : -1;
  return {
    lid: { show: (t > 0 && t < 0.4) || (t > 0.75 && t < 0.95) },
    ...Object.fromEntries(WOLKEN.map((ab, i) => {
      const q = (t - 1.2 - ab) / 2.6, k = q > 0 && q < 1 ? (0.35 + 1.25 * q) * Math.min(1, (1 - q) * 5) : 0;
      return [`wolke${i}`, { show: k > 0, x: -q * 1.6, y: q * q * 3.4, rz: Math.sin(q * 5 + i) * 0.25, sx: k, sy: k }];
    })),
  };
}

export const bildTeile: readonly Part[] = [...kartenTeile, ...LEBT];
/** Die hinteren Karten kommen einen Wimpernschlag später und gehen als Erste. */
export function bildPosen(bilder: readonly Bild[], zeit: number, hell: boolean): Record<string, Pose> {
  const out: Record<string, Pose> = {};
  BILDER.forEach(({ name }, k) => KARTEN[name].forEach(({ licht }, i) => {
    const { auf, seit } = bilder[k]!, steht = aufrecht(auf, zeit - seit - (auf ? i : 2 - i) * 0.12);
    out[`${name}${i}`] = { rx: -(1 - steht) * (Math.PI / 2 - 0.02), rz: NEIGUNG[k]! };
    if (licht) out[`${name}${i}licht`] = { show: hell };
  }));
  return { ...out, ...lebt(bilder[2]!, zeit) };
}
