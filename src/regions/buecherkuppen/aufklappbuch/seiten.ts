import * as THREE from 'three';
import { makeRng } from '../../../core/math.ts';
import type { Geo, Opt } from '../../../view/geo.ts';
import { RIBBON, RIBBON_HALF } from '../../../world/table/shapes.ts';
import { WARE, type V3 } from '../../model.ts';
import { t as zeige } from '../../../sprache/index.ts';
import { praege, widthOf } from '../schrift.ts';
import { EINBAND, GOLD, SEITEN, buchDetail, buchForm, treppe, zeichne } from '../buecher.ts';
import { BUCH, DECKEL, HALB, KISSEN, KISSENHOEHE, OHR, SPRUNG, TREPPE, VORLESER, ZEILEN, hinten, seite } from './masse.ts';

const DRY: Opt = { snow: 0 }, TINTE = 0x8b857b, SCHWARZ = 0x38322d, { w: W, d: D } = HALB;
/** Neigung der Seite an der Stelle u */
const hang = (u: number): number => Math.atan2(seite(u + 0.2) - seite(u - 0.2), 0.4);
/** Fläche aus Dreiecken mit flachen Normalen, `toene` färbt je Ecke */
function flaeche(g: Geo, pos: readonly number[], farbe: number, o: Opt, toene?: readonly number[]): void {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (toene) b.setAttribute('color', new THREE.Float32BufferAttribute(toene, 3));
  b.computeVertexNormals();
  g.add(b, 0, 0, 0, 1, 1, 1, farbe, o);
  b.dispose();
}
const viereck = (a: V3, b: V3, c: V3, d: V3): number[] => [...a, ...b, ...c, ...a, ...c, ...d];

/** Kanten des Papiers vom Falz nach außen, innen dichter */
const KANTEN = 18, kante = (i: number): number => W * (i / KANTEN) ** 1.5;
/** Höhe des Papiers, wie es gebaut ist: zwischen zwei Kanten eben */
function papier(u: number): number {
  const q = Math.min(Math.abs(u), W), i = Math.min(KANTEN - 1, Math.floor(KANTEN * (q / W) ** (2 / 3))), a = kante(i), b = kante(i + 1);
  return seite(a) + ((seite(b) - seite(a)) * (q - a)) / (b - a);
}
/** Seitenblock einer Hälfte: gewölbte Oberseite, ringsum Schnitt bis auf den Deckel */
function block(g: Geo, s: -1 | 1): void {
  const n = KANTEN, pos: number[] = [], us = Array.from({ length: n + 1 }, (_, i) => kante(i) * s).sort((a, b) => a - b);
  for (let i = 0; i < n; i++) {
    const a = us[i]!, b = us[i + 1]!, ya = seite(a), yb = seite(b), za = hinten(a), zb = hinten(b);
    pos.push(...viereck([a, ya, D], [b, yb, D], [b, yb, zb], [a, ya, za]), ...viereck([a, DECKEL, D], [b, DECKEL, D], [b, yb, D], [a, ya, D]), ...viereck([b, DECKEL, zb], [a, DECKEL, za], [a, ya, za], [b, yb, zb]));
  }
  const r = s * W, y = seite(r), h = hinten(r);
  pos.push(...(s > 0 ? viereck([r, DECKEL, D], [r, DECKEL, h], [r, y, h], [r, y, D]) : viereck([r, DECKEL, h], [r, DECKEL, D], [r, y, D], [r, y, h])));
  flaeche(g, pos, SEITEN, { snow: 0.06 });
}
/** Gedruckter Balken auf der Seite, in Stücken, die der Wölbung folgen */
function balken(g: Geo, u0: number, u1: number, v: number, hoch: number, farbe: number): void {
  const n = Math.max(1, Math.ceil((u1 - u0) / (Math.abs(u0) < 8 ? 1 : 2.2)));
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, m = (a + b) / 2;
    g.box(b - a + 0.02, 0.05, hoch, m, (seite(a) + seite(b)) / 2 - 0.02, v, farbe, { ...DRY, rz: hang(m) });
  }
}
/** Der Anfang einer Geschichte, groß genug, um ihn von der Tischkante aus zu lesen */
const GESCHICHTE = 'Wer ganz still saß, hörte die Bahn. Sie fuhr am Meer entlang und an den Büchern vorbei.';
/** Beginnt vor der Spitze des Eselsohrs. */
const SATZ = { u0: -34.5, u1: -7.5, v0: -4, v1: 13.8, zeilen: 6, hoch: 2.3 } as const;
/** Linke Seite, so groß, wie es in die Zeilen passt. Gehört in `schrift`. */
export function geschichte(g: Geo): void {
  const worte = zeige(GESCHICHTE).split(' '), breit = SATZ.u1 - SATZ.u0, luecke = 0.5;
  let zeilen: string[][] = [], hoch: number = SATZ.hoch;
  const lang = (z: readonly string[]): number => (z.reduce((l, wort) => l + widthOf(wort), 0) + luecke * (z.length - 1)) * hoch;
  for (; ; hoch *= 0.97) {
    zeilen = [[]];
    for (const wort of worte) if (lang([...zeilen.at(-1)!, wort]) > breit) zeilen.push([wort]);
    else zeilen.at(-1)!.push(wort);
    if (zeilen.length <= SATZ.zeilen && zeilen.every((z) => lang(z) <= breit)) break;
  }
  zeilen.forEach((z, i) => {
    const v = SATZ.v0 + ((SATZ.v1 - SATZ.v0) * i) / (SATZ.zeilen - 1);
    let u: number = SATZ.u0;
    for (const wort of z) {
      const w = widthOf(wort) * hoch;
      praege(g, wort, u + w / 2, 0.08, v, SCHWARZ, { groesse: hoch, lage: 'liegt', grund: papier });
      u += w + luecke * hoch;
    }
  });
}
/** Umgeknickte Ecke: die helle Rückseite des Blatts, gespiegelt an der Knicklinie */
function eselsohr(g: Geo): void {
  const a: V3 = [OHR.u, seite(OHR.u) + 0.05, -D], b: V3 = [-W, seite(W) + 0.05, OHR.v], dx = b[0] - a[0], dz = b[2] - a[2];
  const t = ((-W - a[0]) * dx + (-D - a[2]) * dz) / (dx * dx + dz * dz), u = 2 * (a[0] + dx * t) + W, v = 2 * (a[2] + dz * t) + D;
  flaeche(g, [...a, ...b, u, seite(u) + 0.35, v], 0xfaf3e0, DRY);
}
/** Webkante, heller als der Stoff; Farben wie das Band über der Papiermühle */
const RAND = 0x6f97c6;
/** Blaues Lesebändchen: kommt hinten vom Gleis über die Kante und läuft durch den Falz nach vorn. */
function band(g: Geo): void {
  const c = Math.cos(BUCH.ry), s = Math.sin(BUCH.ry), pts = RIBBON.map(([x, z]) => [(x - BUCH.x) * c - (z - BUCH.z) * s, (x - BUCH.x) * s + (z - BUCH.z) * c] as const);
  const mitte = (v: number): number => {
    const i = Math.max(1, pts.findIndex((q) => q[1] >= v)), a = pts[i - 1]!, b = pts[i]!;
    return a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]);
  };
  const halb = RIBBON_HALF, n = 44, quer = (v: number, y: (u: number) => number, z = v) => [-halb, 0.22 - halb, 0, halb - 0.22, halb].map((k): V3 => [mitte(v) + k, y(mitte(v) + k), z]);
  /** Falten quer im Stoff, an den Rändern der Seite glatt */
  const falte = (v: number) => (0.1 + 0.1 * Math.sin(v * 2.7 + Math.sin(v * 0.6) * 1.4)) * Math.min(1, (D - Math.abs(v)) / 1.5);
  const auf = (v: number) => (u: number) => seite(u) + 0.07 + falte(v), deckel = () => DECKEL + 0.05;
  const reihen = [quer(-D, () => 0, -D - 1.02), quer(-D, deckel, -D - 1), quer(-D, deckel, -D - 0.06), quer(-D, auf(-D), -D - 0.06), ...Array.from({ length: n + 1 }, (_, i) => { const v = -D + (2 * D * i) / n; return quer(v, auf(v)); }), quer(D, auf(D), D + 0.06), quer(D, deckel, D + 0.06), quer(D, deckel, D + 1), quer(D, () => 0.3, D + 1.02)];
  // Weicher Schatten auf dem Papier: am Stoff dunkel, nach außen so hell wie die Seite.
  const schatten: number[] = [], toene: number[] = [], ton = [0.4, 0.74, 1] as const, breit = 0.65;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    // Er liegt knapp unter dem Stoff und knapp über dem Papier.
    const ecke = (j: number, q: number): V3 => { const v = -D + (2 * D * j) / n, u = mitte(v) + s * (halb - 0.1 + q * breit); return [u, papier(u) + 0.06 - q * 0.01, v]; };
    const [x, y] = s > 0 ? [k, k + 1] : [k + 1, k];
    schatten.push(...viereck(ecke(i, x), ecke(i + 1, x), ecke(i + 1, y), ecke(i, y)));
    for (const q of [x, x, y, x, y, y]) toene.push(ton[q]!, ton[q]!, ton[q]!);
  }
  flaeche(g, schatten, SEITEN, { snow: 0.06 }, toene);
  // Drei Töne statt eines: In den Falten liegt Schatten, auf den Kämmen Licht.
  for (const [ton, tief] of [0.66, 0.8, 0.92].entries()) for (const rand of [false, true]) {
    const pos: number[] = [], farbe = new THREE.Color(rand ? RAND : WARE.papier).multiplyScalar(tief).getHex();
    for (let i = 1; i < reihen.length; i++) if (Math.min(2, Math.floor((Math.sin(reihen[i]![2]![2] * 2.7 + Math.sin(reihen[i]![2]![2] * 0.6) * 1.4) + 1) * 1.5)) === ton) for (let k = 0; k < 4; k++) if ((k === 0 || k === 3) === rand) pos.push(...viereck(reihen[i - 1]![k]!, reihen[i]![k]!, reihen[i]![k + 1]!, reihen[i - 1]![k + 1]!));
    flaeche(g, pos, farbe, { snow: 0, stuff: 'stoff' });
  }
}

/** Buchdeckel, Seiten, die großen Zeilen und das Lesebändchen im Falz */
export function buchBau(g: Geo): void {
  // Der Deckel spart hinten links die Ecke am Gleis aus.
  g.box(W * 2 + 2, DECKEL + 0.3, D + 0.9 - OHR.v, 0, -0.3, (D + 0.9 + OHR.v) / 2, EINBAND.weinrot, { snow: 0.5 });
  g.box(W + 1 - OHR.u, DECKEL + 0.3, D + 0.9 + OHR.v, (W + 1 + OHR.u) / 2, -0.3, (OHR.v - D - 0.9) / 2, EINBAND.weinrot, { snow: 0.5 });
  block(g, -1);
  block(g, 1);
  eselsohr(g);
  // Rechts vorn: Zeilen zum Hüpfen, ein Wort je zwei Sprünge, dazu die Punkte
  for (const v of ZEILEN) {
    for (let k = 0; k < SPRUNG.zahl; k += 2) balken(g, SPRUNG.von + k * SPRUNG.weit - 0.75, SPRUNG.von + (k + 2) * SPRUNG.weit - 1.35, v, 0.5, TINTE);
    for (const k of SPRUNG.punkte) { const u = SPRUNG.von + k * SPRUNG.weit - 0.55; g.cyl(0.28, 0.28, 0.05, u, seite(u) - 0.01, v + 0.2, TINTE, { ...DRY, rz: hang(u) }, 12); }
  }
  band(g);
}
const STUFEN = treppe(5, HALB.w, TREPPE.v, TREPPE.b, seite(HALB.w) - TREPPE.fuss, Math.PI / 2, TREPPE.fuss, TREPPE.auf);
/** Treppe aus Broschüren, Kissen aus alten Bänden und das Buch, auf dem man zum Vorlesen steht */
export function moebel(g: Geo): void {
  zeichne(g, STUFEN, buchForm);
  const farben = [EINBAND.tanne, EINBAND.ocker, EINBAND.petrol, EINBAND.rost, EINBAND.pflaume];
  // Es wird täglich darauf gesessen, Schnee bleibt da nicht liegen.
  const schnee = g.snow;
  g.snow = 0.12;
  KISSEN.forEach(([u, v], i) => g.at(u, seite(u) - 0.02, v, ((i % 3) - 1) * 0.2, () => buchForm(g, { w: 1.15, h: KISSENHOEHE, d: 0.95, farbe: farben[i % 5]! })));
  g.at(VORLESER.u, seite(VORLESER.u) - 0.02, VORLESER.v, 0.06, () => buchForm(g, { w: 2, h: VORLESER.h + 0.02, d: 1.3, farbe: EINBAND.weinrot }));
  g.snow = schnee;
}
/** Aus der Nähe: einzelne Blätter im Schnitt, Goldrand am Deckel, Stufen */
export function nahes(g: Geo): void {
  zeichne(g, STUFEN, buchDetail);
  const r = makeRng(9);
  for (let i = 1; i < 7; i++) {
    const q = (i + r() * 0.5) / 7.5, y = (u: number) => DECKEL + (seite(u) - DECKEL) * q, ton = i % 2 ? 0xc9b68c : 0xd8c8a2;
    for (const s of [-1, 1]) for (let k = 0; k < 10; k++) {
      const [a, b] = [s * W * (k / 10) ** 1.4, s * W * ((k + 1) / 10) ** 1.4].sort((c, d) => c - d) as [number, number];
      g.box(Math.hypot(b - a, y(b) - y(a)), 0.035, 0.03, (a + b) / 2, (y(a) + y(b)) / 2, D + 0.005, ton, { ...DRY, rz: Math.atan2(y(b) - y(a), b - a) });
    }
    g.box(0.03, 0.035, D * 2 - 0.1, W + 0.005, y(W), 0, ton, DRY);
  }
  g.box(W * 2 + 1.4, 0.03, 0.09, 0, DECKEL, D + 0.5, GOLD, DRY);
  g.box(0.09, 0.03, D * 2, W + 0.6, DECKEL, 0, GOLD, DRY);
}
