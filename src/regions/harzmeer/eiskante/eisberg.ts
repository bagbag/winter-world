import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw } from '../../contract.ts';
import { HUE, match, sheet, slat, turn } from '../kit.ts';
import { EIS, STIEL } from './masse.ts';
import { auf, mulde } from './schlange.ts';

/* Ein Eis am Stiel, das jemand ins Meer gelegt hat: vorn Himbeere, zum Stiel hin Vanille. An der Ecke neben dem Stiel hat jemand abgebissen. */
const { lang: L, breit, dick } = EIS, H = breit / 2, BISS = { s: L + 0.25, v: H + 0.2, r: 2.4 };
/** Umriss von oben: Ecke bei `s`, `v`, dazu ihr Fußpunkt `m` auf der Mittellinie; `biss` liegt in der Bissstelle */
type Ecke = { readonly m: number; readonly s: number; readonly v: number; readonly biss?: boolean };
const UM: readonly Ecke[] = (() => {
  const p: Ecke[] = [], ecke = 0.7;
  // Rundes Ende, vordere Kante bis zum Biss, Stielende, hintere Kante
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (1.5 - i / 14); p.push({ m: H, s: H + Math.cos(a) * H, v: Math.sin(a) * H }); }
  const anfang = BISS.s - Math.sqrt(BISS.r ** 2 - (BISS.v - H) ** 2), ende = BISS.v - Math.sqrt(BISS.r ** 2 - (BISS.s - L) ** 2);
  for (let i = 1; i <= 8; i++) p.push({ m: H + ((10.4 - H) * i) / 8, s: H + ((anfang - H) * i) / 8, v: H });
  // Drei Zähne nebeneinander: Jeder hat eine kleine runde Kerbe hinterlassen.
  const von = Math.atan2(H - BISS.v, anfang - BISS.s) + TAU, bis = Math.atan2(ende - BISS.v, L - BISS.s) + TAU;
  for (let i = 1; i < 18; i++) { const k = i / 18, a = von + (bis - von) * k, r = BISS.r + 0.1 * Math.abs(Math.sin(k * Math.PI * 3)); p.push({ biss: true, m: lerp(10.4, L - 1.5, k), s: BISS.s + Math.cos(a) * r, v: BISS.v + Math.sin(a) * r }); }
  for (let i = 0; i < 4; i++) p.push({ m: L - 1.5, s: L, v: lerp(ende, ecke - H, i / 4) });
  for (let i = 0; i <= 4; i++) { const a = -Math.PI * (i / 8); p.push({ m: L - 1.5, s: L - ecke + Math.cos(a) * ecke, v: -H + ecke + Math.sin(a) * ecke }); }
  for (let i = 8; i >= 1; i--) p.push({ m: H + ((L - 1.5 - H) * i) / 9, s: H + ((L - H - ecke) * i) / 9, v: -H });
  return p;
})();
export const umrissEis: readonly XZ[] = UM.map(({ s, v }) => { const [x, , z] = auf(s, v); return [x, z]; });

const HIMBEER = 0xd8344f, VANILLE = 0xf8ecd2, REIF = new THREE.Color(0xf7eef0);
function eis(g: Geo): void {
  // Ringe von unten nach innen: Anteil des Wegs vom Rand zur Mittellinie, Höhe über der Oberseite
  const ringe: readonly (readonly [innen: number, d: number])[] = [[0.05, -dick], [0, -dick + 0.3], [0, -0.42], [0.03, -0.17], [0.09, -0.04], [0.17, 0], [0.3, 0], [0.33, -0.26], [0.48, -0.26], [0.51, 0], [0.8, 0], [1, 0]];
  const n = UM.length, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), rot = new THREE.Color(HIMBEER), gelb = new THREE.Color(VANILLE);
  for (const [t, d] of ringe) for (const { m, s: s0, v: v0, biss } of UM) {
    const s = s0 + (m - s0) * t, v = v0 * (1 - t), oben = smooth(-0.9, -0.3, d);
    // Die beiden Rillen aus der Form laufen zu den Enden hin aus.
    const tief = d === -0.26 ? smooth(1.8, 2.6, s) * smooth(11, 10.2, s) : 0, flach = d === -0.26 ? 0.26 * (1 - tief) : 0;
    pos.push(...auf(s, v, d + flach + mulde(s, v) * oben));
    c.lerpColors(rot, gelb, smooth(7.4, 7.7, s + 0.18 * Math.sin(v * 2.3)));
    // Unter der Vanille steckt Himbeere, das sieht man nur im Biss.
    if (biss && d < -0.4) c.set(0xe0526a);
    // Unten hell vom Wasser ausgewaschen, oben am Rand bereift
    c.lerp(REIF, clamp((biss ? 0.2 : 0.5) * smooth(-1.1, -dick, d) + (d === -0.17 ? 0.3 : 0) + 0.45 * smooth(2.6, 0.6, s))).multiplyScalar(1 - 0.3 * tief);
    col.push(c.r, c.g, c.b);
  }
  for (let j = 1; j < ringe.length; j++) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + ((i + 1) % n); idx.push(a, b, b + n, a, b + n, a + n); }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  g.add(b.toNonIndexed(), 0, 0, 0, 1, 1, 1, 0xffffff, { snow: 0.12 });
}
/** Schneewehe auf dem Eis, an der Rückseite, wo niemand geht */
const wehe = (g: Geo, s: number, v: number, l: number, b: number, h: number): void => {
  const [x, y, z] = auf(s, v, mulde(s) - 0.04);
  g.ball(1, x, y, z, 0xf6f9fd, { sx: l, sy: h, sz: b, rz: EIS.neigung, snow: 0, stuff: 'schnee' }, 14);
};
const [lx, ly, lz] = auf(6.9, -2.5);
/** Nachtlicht: eine Murmel auf einem Streichholz */
export const NACHTLICHT = [lx, ly + 1.95, lz] as const;
export const eisberg: { readonly base: Draw; readonly detail: Draw } = {
  base: (g) => {
    eis(g);
    wehe(g, 9.6, -2.5, 1.9, 0.62, 0.55);
    wehe(g, 4.6, -2.45, 1.5, 0.6, 0.42);
    match(g, [lx, ly - 0.1, lz], [lx, ly + 1.7, lz], 0.06, HUE.wood, false);
    turn(g, [[0.09, 1.66], [0.17, 1.74], [0.15, 1.78], [0, 1.78]], lx, ly, lz, HUE.brass, { seg: 9, snow: 0 });
    g.ball(0.21, ...NACHTLICHT, 0xffc27a, { snow: 0, glow: 3.4, q: -1 }, 10);
  },
  detail: (g) => {
    // Hemdknöpfe als Tritte am runden Ende, dort steigen alle aus dem Wasser
    for (const s of [2.2, 3.15]) {
      const [x, y, z] = auf(s, -0.6);
      g.cyl(0.42, 0.44, 0.05, x, y, z, HUE.flour, { rz: EIS.neigung, snow: 0 }, 14);
    }
    // Angetaute Tropfen laufen an der Vorderseite herunter.
    for (const [s, l] of [[3.8, 0.7], [5.3, 1.1], [6.4, 0.6], [8.4, 0.9], [9.3, 0.55]] as const) {
      const [x, y, z] = auf(s, H + 0.015, -0.35 - l), farbe = s < 7.5 ? HIMBEER : VANILLE;
      g.ball(0.13, x, y, z, farbe, { snow: 0, sy: 1.15, sz: 0.5 }, 9);
      g.cone(0.123, l, x, y + 0.03, z, farbe, { snow: 0, sz: 0.5 }, 9);
    }
  },
};
/** Der Stiel federt um seine Wurzel im Eis, Länge entlang +x. */
export const WURZEL = auf(STIEL.von, 0, -STIEL.tief);
export const stiel: Draw = (g) => slat(g, STIEL.bis - STIEL.von, STIEL.breit, 0.16, (STIEL.bis - STIEL.von) / 2, -0.08, 0, HUE.wood, { rx: -Math.PI / 2, snow: 0.25, stuff: 'holz' });
/** Krone aus Tropfen, Radius 1. Sie wächst und fällt mit ihrer Größe. */
export const krone: Draw = (g) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, k = 0.8 + 0.15 * ((i * 7) % 3);
    g.ball(0.085 * k, Math.sin(a) * 0.95, 0.75 * k, Math.cos(a) * 0.95, 0xe4f6f8, { snow: 0, sy: 1.5 }, 4);
    if (i % 2) g.ball(0.055, Math.sin(a + 0.25) * 0.6, 1.1 * k, Math.cos(a + 0.25) * 0.6, 0xe4f6f8, { snow: 0 }, 4);
  }
  sheet(g, 'spritzkrone', 18, 1, (u, v) => { const a = u * TAU, r = 0.55 + v * 0.35; return [Math.sin(a) * r, v * (0.45 + 0.25 * Math.abs(Math.sin(a * 5.5))), Math.cos(a) * r]; }, 0xbfe6ea, { snow: 0, both: true });
};
/** Größe der Krone nach Sekunden, 0 heißt fort */
export const SPRITZT = 0.75;
export const spritzt = (alter: number): number => (alter < 0 || alter > SPRITZT ? 0 : Math.sin((alter / SPRITZT) ** 0.7 * Math.PI));
