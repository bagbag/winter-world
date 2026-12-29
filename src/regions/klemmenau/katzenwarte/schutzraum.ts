import * as THREE from 'three';
import { KIND } from '../../../view/windows.ts';
import { TAU, makeRng, noise2, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { buch, kerze, polster } from '../../einrichtung.ts';
import type { Model } from '../../model.ts';
import { C, DRY, bild, dreh, kreis, pfötchen, windowAt, zug, type P2 } from './kit.ts';

/** Schutzraum in einer Flachbatterie. Drinnen brennen Kerzen, die keinen Strom brauchen. Seit Jahren kommt man vor allem wegen des Tees. */
export type SchutzraumState = { /** 0 zu … 1 offen */ readonly tür: number; /** Drehung des Ausgucks aus Trinkhalm */ readonly ausguck: number };
const B = 7.6, T = 6.4, H = 2.9, W = 0.22, TÜR = 1.35, SCHEITEL = 2.25, V = T / 2;
const HALM = [2.6, H, -1.6] as const;

/* ---------------------------------------------------------------- Innen */
/** Innenseite der Wände, Oberkante der Dielen, Decke */
const IW = B / 2 - W - 0.02, ID = V - W - 0.02, BODEN = 0.08, DECKE = H - 0.05;
/** Dochte: auf dem Tisch, auf dem Regal, im Halter neben dem Bild. Sie brennen Tag und Nacht, mit oder ohne Netz. */
const TISCH = 0.89, KERZEN = [[0, TISCH + 0.46, -0.35, 1.5], [2.72, 2.42, -ID + 0.24, 0.7], [-3.05, 2.02, -ID + 0.2, 0.7]] as const;
export const schutzLicht = (offen: (w: World) => number): InteriorPlan => ({
  box: { x0: -IW, x1: IW, y0: BODEN, y1: DECKE, z0: -ID, z1: ID },
  lights: [
    { kind: 'fenster', at: [0, SCHEITEL / 2 + 0.05, ID], size: [2 * TÜR, SCHEITEL - 0.1], ry: Math.PI, on: offen },
    ...[-2.62, 2.62].map((x) => ({ kind: 'fenster', at: [x, 1.58, ID], size: [1, 0.76], ry: Math.PI }) as const),
    ...KERZEN.map(([x, y, z, power]) => ({ kind: 'kerze', at: [x, y + 0.1, z + 0.02], power, on: () => 1 }) as const),
  ],
});
const HOLZ = { stuff: 'holz' } as const, STOFF = { stuff: 'stoff' } as const, PUTZ = { stuff: 'putz' } as const, KISSEN = [C.rot, 0x3f9a62, C.blau, 0xf0b93a] as const;

/** Haut des Raums und alles, worauf jemand sitzt */
export function schutzFest(g: Geo): void {
  g.box(2 * IW, 0.012, 2 * ID, 0, BODEN, 0, 0xa87a4c, { stuff: 'bretter' });
  g.box(2 * IW, 0.03, 2 * ID, 0, DECKE, 0, 0xb98f62, { stuff: 'latten' });
  // Unten Täfelung, oben Tapete mit Streifen
  g.box(2 * IW, 1.02, 0.03, 0, 0.06, -ID, 0x9a6d42, { stuff: 'latten' });
  g.box(2 * IW, DECKE - 1.05, 0.03, 0, 1.06, -ID, 0xe9c79a, PUTZ);
  g.box(2 * IW, 0.06, 0.07, 0, 1.05, -ID + 0.02, C.holzDunkel, HOLZ);
  for (const s of [-1, 1]) {
    g.box(0.03, 1.02, 2 * ID, s * IW, 0.06, 0, 0x9a6d42, { stuff: 'latten' });
    g.box(0.03, DECKE - 1.05, 2 * ID, s * IW, 1.06, 0, 0xe2ba8a, PUTZ);
    g.box(0.07, 0.06, 2 * ID, s * (IW - 0.02), 1.05, 0, C.holzDunkel, HOLZ);
    g.box(IW - TÜR, DECKE - 0.06, 0.03, (s * (IW + TÜR)) / 2, 0.06, ID, 0xe2ba8a, PUTZ);
  }
  for (let i = -4; i <= 4; i++) g.box(0.05, DECKE - 1.1, 0.012, i * 0.78, 1.1, -ID + 0.02, 0xcf9a62, PUTZ);
  for (const z of [-1.7, 0.2, 2.1]) g.box(2 * IW, 0.13, 0.16, 0, DECKE - 0.13, z, C.holzDunkel, HOLZ);
  // Bänke: Jedes Kissen ist anders platt gesessen.
  for (const s of [-1, 1]) {
    const x = s * (IW - 0.36);
    g.box(0.62, 0.1, 3.7, x, 0.44, -0.3, C.holz, HOLZ);
    for (const z of [-1.9, 1.3]) g.box(0.5, 0.42, 0.12, x, 0.05, z, C.holzDunkel, HOLZ);
    for (let i = 0; i < 4; i++) polster(g, 0.5, 0.13 + ((i * 3 + s) % 3) * 0.02, 0.66, x, 0.53, -1.6 + i * 0.95, KISSEN[(i + (s > 0 ? 1 : 0)) % 4]!, { ry: ((i * 5) % 3 - 1) * 0.09 });
  }
  g.box(2.9, 0.1, 0.6, -0.3, 0.44, -ID + 0.38, C.holz, HOLZ);
  g.box(0.12, 0.42, 0.5, -1.4, 0.05, -ID + 0.38, C.holzDunkel, HOLZ);
  g.box(0.12, 0.42, 0.5, 0.8, 0.05, -ID + 0.38, C.holzDunkel, HOLZ);
  g.cyl(0.92, 0.92, 0.09, 0, TISCH - 0.09, -0.35, C.holz, HOLZ, 18);
  g.cyl(0.13, 0.2, 0.76, 0, 0.05, -0.35, C.holzDunkel, HOLZ, 8);
}

/** Was auf Tisch, Regal und Boden liegt. Die Wege zu den Plätzen bleiben frei. */
export function schutzNah(g: Geo): void {
  const an = -3, r = makeRng(29);
  // Drei Kerzen: dick auf dem Tisch, im Marmeladendeckel, im Blechhalter
  kerze(g, 0, TISCH + 0.02, -0.35, 0.42, { r: 0.085, glow: an });
  g.cyl(0.17, 0.14, 0.025, 0, TISCH, -0.35, C.messing, { stuff: 'metall' }, 9);
  kerze(g, KERZEN[1][0], 2.12, KERZEN[1][2], 0.28, { r: 0.055, color: C.rot, glow: an });
  kerze(g, KERZEN[2][0], 1.74, KERZEN[2][2], 0.26, { r: 0.05, glow: an });
  g.box(0.24, 0.02, 0.24, KERZEN[2][0], 1.72, KERZEN[2][2], C.messing, { stuff: 'metall' });
  g.box(0.24, 0.5, 0.015, KERZEN[2][0], 1.72, -ID + 0.035, C.messing, { stuff: 'metall' });
  // Becher und Karten: Einer hat das Spiel gewonnen und ist gegangen.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.5, x = Math.cos(a) * 0.62, z = -0.35 + Math.sin(a) * 0.62;
    g.cyl(0.095, 0.075, 0.17, x, TISCH, z, [C.rot, C.creme, C.blau, 0x3f9a62, 0xf0b93a][i]!, {}, 8);
    g.cyl(0.075, 0.075, 0.006, x, TISCH + 0.166, z, 0x5a3018, {}, 7);
    for (let k = 0; k < (i === 2 ? 4 : 2); k++) g.box(0.13, 0.006, 0.19, Math.cos(a + 0.6) * 0.38 + k * 0.045, TISCH + 0.001 + k * 0.006, -0.35 + Math.sin(a + 0.6) * 0.38, k % 2 ? 0xd9c9a4 : C.papier, { ry: -a + k * 0.3 });
  }
  // Kanne auf dem Stövchen; das Teelicht darin schimmert nur
  for (const s of [-1, 1]) g.box(0.03, 0.09, 0.26, 0.42 + s * 0.12, TISCH, -0.72, C.eisen);
  g.cone(0.03, 0.07, 0.42, TISCH + 0.01, -0.72, 0xffa63c, { glow: -2 }, 4);
  g.add(dreh([[0.13, 0], [0.24, 0.08], [0.26, 0.22], [0.17, 0.38], [0.08, 0.41], [0, 0.44]], 11), 0.42, TISCH + 0.09, -0.72, 1, 1, 1, 0xb5506a);
  g.beam([0.62, TISCH + 0.25, -0.72], [0.8, TISCH + 0.42, -0.74], 0.035, 0xb5506a);
  // Regal: Fischdosen, Kerzenvorrat, Wolle
  for (const y of [1.45, 2.05]) g.box(2.7, 0.07, 0.36, 1.6, y, -ID + 0.2, C.holzDunkel, HOLZ);
  for (let i = 0; i < 6; i++) g.box(0.34, 0.12, 0.24, 0.5 + (i % 3) * 0.42, 1.52 + (i > 2 ? 0.12 : 0), -ID + 0.2, [C.blau, C.rot, C.blau][i % 3]!, { stuff: 'metall', ry: ((i * 7) % 5 - 2) * 0.06 });
  for (let i = 0; i < 5; i++) g.cyl(0.05, 0.05, 0.3, 1.9 + i * 0.13, 1.52, -ID + 0.2, i % 2 ? C.creme : C.rot, {}, 6);
  g.cyl(0.05, 0.05, 0.3, 2.7, 1.57, -ID + 0.24, C.creme, { rz: Math.PI / 2 }, 6);
  for (let i = 0; i < 4; i++) g.ball(0.17, 0.5 + i * 0.4, 2.28, -ID + 0.22, [C.rot, C.creme, 0x3f9a62, 0xb5506a][i]!, STOFF, 7);
  for (let i = 0; i < 3; i++) buch(g, 2.24, 2.12 + i * 0.04, -ID + 0.2, [C.blau, 0x8a2f28, 0x3f9a62][i]!, 0.2 - i * 0.25, 1.4);
  // Adas Fußwärmer für die Katze, Größe 86, bis zur Ferse fertig. Der Faden läuft zum Knäuel unter der Bank.
  g.add(dreh([[0.17, -0.75], [0.2, -0.7], [0.18, -0.2], [0.2, 0], [0.17, 0.02]], 9), -0.35, 2.36, -ID + 0.26, 1, 1, 0.55, 0xb5506a, STOFF);
  for (const y of [1.72, 1.92, 2.12]) g.cyl(0.205, 0.205, 0.05, -0.35, y, -ID + 0.26, C.creme, { ...STOFF, sz: 0.56 }, 9);
  for (const s of [-1, 1]) g.beam([-0.35 - s * 0.24, 1.72, -ID + 0.4], [-0.35 + s * 0.24, 1.58, -ID + 0.42], 0.012, C.messing);
  zug(g, [[-0.35, 2.36, -ID + 0.2], [-0.35, 2.46, -ID + 0.03]], 0.02, C.eisen);
  zug(g, [[-0.4, 1.62, -ID + 0.34], [-0.62, 0.95, -ID + 0.6], [-0.75, 0.28, -ID + 0.75]], 0.009, 0xb5506a);
  g.ball(0.2, -0.75, 0.27, -ID + 0.62, 0xb5506a, STOFF, 8);
  // Stiefel zum Trocknen, Futternapf, für alle Fälle gefüllt
  for (const [x, c] of [[-1.85, C.schwarz], [-1.66, C.schwarz], [1.4, C.rot]] as const) { g.box(0.13, 0.27, 0.14, x, BODEN, -ID + 0.2, c); g.box(0.13, 0.1, 0.17, x, BODEN, -ID + 0.34, c); }
  g.add(dreh([[0.24, 0], [0.2, 0.13], [0.16, 0.13], [0.13, 0.05], [0, 0.05]], 10), 1.95, BODEN, -ID + 0.5, 1, 1, 1, C.blau);
  for (let i = 0; i < 3; i++) g.box(0.17, 0.03, 0.05, 1.93 + i * 0.03, BODEN + 0.06 + i * 0.025, -ID + 0.44 + i * 0.05, 0x9fb2bd, { ry: i * 0.9, stuff: 'metall' });
  // Nasse Tritte von der Tür herein, vor dem Tisch teilen sie sich
  for (let i = 0; i < 9; i++) bild(g, kreis(0.07, 0, 0, 6, 0.13), (i % 2 ? 0.13 : -0.13) + Math.max(0, i - 4) * 0.27, BODEN + 0.018, 2.75 - Math.min(i, 5) * 0.27 - Math.max(0, i - 5) * 0.12, 0x5e4029, { rx: -Math.PI / 2 });
  // Papierfische unter dem Balken, von Kindern geschnitten, keiner gleich lang
  g.box(5.4, 0.012, 0.012, 0, DECKE - 0.36, -1.6, C.papier);
  for (let i = 0; i < 9; i++) bild(g, [[-0.2, 0], [-0.06, 0.08], [0.08, 0.05], [0.13, 0], [0.22, 0.08], [0.22, -0.08], [0.13, 0], [0.08, -0.05], [-0.06, -0.08]].map(([x, y]): P2 => [x!, y!]), -2.4 + i * 0.6, DECKE - 0.46, -1.59, [C.rot, C.blau, C.creme, 0x3f9a62, 0xf0b93a][i % 5]!, { rz: r.range(-0.3, 0.3) }, r.range(0.8, 1.15));
  // Strichliste der Alarme, von niemandem nachgezählt
  for (let i = 0; i < 13; i++) bild(g, [[-0.012, 0], [0.012, 0], [0.012, 0.16], [-0.012, 0.16]], -0.98 + (i % 5) * 0.06 + (i % 5 === 4 ? -0.14 : 0), 2.3 - Math.floor(i / 5) * 0.23, -ID + 0.034, 0x5a3b26, { rz: i % 5 === 4 ? 1.1 : r.range(-0.1, 0.1) });
  // Wandbild: das Dorf aus Sicht der Kinder. Die Pfote ist größer als die Häuser und trägt eine Schleife.
  g.at(-1.9, 1.75, -ID + 0.03, 0, () => {
    g.box(1.5, 1.05, 0.05, 0, -0.52, 0, C.holzDunkel, HOLZ);
    g.box(1.36, 0.91, 0.02, 0, -0.455, 0.03, 0xcfe2ee, PUTZ);
    bild(g, [[-0.68, -0.45], [0.68, -0.45], [0.68, -0.22], [-0.68, -0.18]], 0, 0, 0.045, C.creme, PUTZ);
    for (const x of [-0.5, -0.22]) {
      bild(g, [[x - 0.09, -0.22], [x + 0.09, -0.22], [x + 0.09, -0.06], [x - 0.09, -0.06]], 0, 0, 0.05, C.rot, PUTZ);
      bild(g, [[x - 0.13, -0.06], [x + 0.13, -0.06], [x, 0.06]], 0, 0, 0.05, C.holzDunkel, PUTZ);
    }
    pfötchen(g, 0.3, 0.0, 0.05, 0.27, C.fell, PUTZ);
    for (const s of [-1, 1]) bild(g, s < 0 ? [[0.3, -0.3], [0.13, -0.21], [0.13, -0.39]] : [[0.3, -0.3], [0.47, -0.39], [0.47, -0.21]], 0, 0, 0.055, C.rot, PUTZ);
  });
}

/** Eine Wehe um die drei Wände ohne Tür: am Blech hoch, nach außen hohl auslaufend, an den Ecken vom Wind ausgeblasen. Unter den Fenstern vorn läuft sie aus. */
function schneewehe(g: Geo): void {
  const vorn = 2.2, x = B / 2, seite = vorn + V, fuß: (readonly [x: number, z: number, winkel: number, amEck: number])[] = [];
  const wand = (n: number, von: P2, bis: P2, winkel: number) => {
    const lang = Math.hypot(bis[0] - von[0], bis[1] - von[1]);
    for (let i = 0; i <= n; i++) { const k = i / n, eck = (winkel < 0 ? 1 - k : winkel > 0 ? k : Math.min(k, 1 - k)) * lang; fuß.push([von[0] + (bis[0] - von[0]) * k, von[1] + (bis[1] - von[1]) * k, winkel, eck]); }
  };
  // Winkel der Außenrichtung, 0 zeigt nach hinten; über die Ecken dreht er sich weiter.
  wand(10, [-x, vorn], [-x, -V], -Math.PI / 2);
  fuß.push([-x, -V, -Math.PI / 4, 0]);
  wand(14, [-x, -V], [x, -V], 0);
  fuß.push([x, -V, Math.PI / 4, 0]);
  wand(10, [x, -V], [x, vorn], Math.PI / 2);
  const reihen = [0, 0.16, 0.36, 0.62, 1], pos: number[] = [], idx: number[] = [];
  fuß.forEach(([fx, fz, winkel, eck], i) => {
    const n = noise2(fx * 0.55 + 3, fz * 0.55 + 8), ende = winkel ? smooth(0, 1.9, seite - eck) : 1;
    const hoch = (0.3 + 0.75 * n) * (0.45 + 0.55 * smooth(0, 1.6, eck)) * ende, breit = (0.4 + 0.55 * noise2(fx * 0.8 + 20, fz * 0.8)) * (0.3 + 0.7 * ende);
    // Innen steckt sie ein wenig im Blech, außen im Boden.
    for (const v of reihen) pos.push(fx + Math.sin(winkel) * (v * breit - 0.04), hoch * (1 - v) ** 1.7 - 0.03 * v, fz - Math.cos(winkel) * (v * breit - 0.04));
    if (i) for (let j = 1; j < reihen.length; j++) { const p = i * reihen.length + j, q = p - reihen.length; idx.push(q - 1, p - 1, p, q - 1, p, q); }
  });
  // Rückseite und Boden mit eigenen Ecken, damit die Wehe ein geschlossener Körper ist und die Rundung oben weich bleibt
  const n = reihen.length, ab = pos.length / 3;
  fuß.forEach((_, i) => {
    const o = i * n * 3, a = (i * n + n - 1) * 3;
    pos.push(pos[o]!, pos[o + 1]!, pos[o + 2]!, pos[o]!, -0.04, pos[o + 2]!, pos[a]!, pos[a + 1]!, pos[a + 2]!);
    if (i) for (const j of [1, 2]) { const p = ab + i * 3 + j, q = p - 3; idx.push(q - 1, p, p - 1, q - 1, q, p); }
  });
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  g.add(b.toNonIndexed(), 0, 0, 0, 1, 1, 1, C.schnee);
}

export const schutzraum: Model<SchutzraumState> = {
  name: 'Schutzraum Flachbatterie',
  area: { x0: -5, x1: 5, z0: -4.2, z1: 5, top: 5.6 },
  base: (g) => {
    const blau = 0x2d5f8f, gelb = 0xe6b63c;
    // Wände einzeln: Man sieht durch die Tür hinein
    const wand = (w: number, d: number, x: number, z: number) => {
      g.box(w, 0.75, d, x, 0, z, gelb, DRY);
      g.box(w, H - 0.75, d, x, 0.75, z, blau, DRY);
    };
    wand(B, W, 0, -V + W / 2);
    for (const s of [-1, 1]) {
      wand(W, T - 2 * W, s * (B / 2 - W / 2), 0);
      wand(B / 2 - TÜR, W, s * (B / 4 + TÜR / 2), V - W / 2);
    }
    g.box(2 * TÜR, H - SCHEITEL, W, 0, SCHEITEL, V - W / 2, blau, DRY);
    g.box(B, 0.24, T, 0, H, 0, 0x2a2622, DRY);
    g.box(B - 0.5, 0.2, T - 0.5, 0, H + 0.22, 0, C.schnee);
    g.box(B - 0.3, 0.08, T - 0.3, 0, 0, 0, 0x8a6242, DRY);
    // Kontaktzungen: die lange beschirmt den Eingang, die kurze trägt das Schild
    for (const [x, w, p] of [[-0.3, 2.9, [[H + 0.24, V - 1.4], [H + 0.5, V - 0.7], [H + 0.62, V + 0.2], [H + 0.42, V + 1.2], [H - 0.1, V + 1.9]]], [2.65, 1.25, [[H + 0.24, V - 1], [H + 0.55, V - 0.5], [H + 1.25, V - 0.25], [H + 1.75, V - 0.2]]]] as const)
      for (let i = 1; i < p.length; i++) {
        const [ay, az] = p[i - 1]!, [by, bz] = p[i]!, l = Math.hypot(by - ay, bz - az);
        g.box(w, 0.09, l + 0.05, x, (ay + by) / 2 - 0.045, (az + bz) / 2, C.messing, { rx: -Math.atan2(by - ay, bz - az), snow: i > 1 && by < ay + 0.2 ? 0.75 : 0.2 });
      }
    schneewehe(g);
  },
  detail: (g) => {
    // Außen: Zuckerwürfelmauer, Bohlen vor der Tür, Laterne, Holzstapel, Becherbrett
    for (let y = 0; y < 3; y++) for (let i = 0; i < 6 - y; i++) for (const s of [-1, 1]) {
      const n = (i + y * 0.5) * 0.52;
      if (s > 0 && y === 2 && i > 1) continue;
      g.box(0.47, 0.47, 0.47, s * (1.75 + n), y * 0.475, V + 1.75 - n * 0.22, 0xfbfaf6, { ry: s * 0.21 + ((i * 7 + y * 3) % 5 - 2) * 0.03, snow: 0.5 });
    }
    for (let i = 0; i < 6; i++) g.box(2.3, 0.06, 0.28, 0, 0.01, V + 0.2 + i * 0.33, i % 2 ? C.holz : 0x9a6d42, { snow: 0.25, ry: (i % 3 - 1) * 0.015 });
    g.beam([-1.55, SCHEITEL + 0.35, V + 0.02], [-1.55, SCHEITEL + 0.35, V + 0.5], 0.03, C.eisen, DRY);
    g.cyl(0.13, 0.16, 0.08, -1.55, SCHEITEL + 0.2, V + 0.5, C.eisen, DRY, 10);
    g.ball(0.13, -1.55, SCHEITEL + 0.12, V + 0.5, C.warm, { snow: 0, glow: -1.8 }, 10);
    // Pfoten im Schild auf der Seitenwand, Blitz auf der Rückseite, Plus und Minus
    for (const s of [-1, 1]) g.at(s * (B / 2 + 0.01), 1.75, 0.2, (s * Math.PI) / 2, () => {
      bild(g, [[-0.8, 0.8], [-0.8, -0.1], [-0.45, -0.68], [0, -0.95], [0.45, -0.68], [0.8, -0.1], [0.8, 0.8]], 0, 0, 0.01, C.creme);
      pfötchen(g, 0, -0.05, 0.02, 0.42, C.fell);
    });
    bild(g, [[0.35, 0.95], [-0.45, -0.1], [-0.02, -0.1], [-0.3, -0.95], [0.5, 0.18], [0.06, 0.18]].map(([x, y]): P2 => [x!, y!]), 0, 1.8, -V - 0.01, 0xe6b63c, { ry: Math.PI });
    g.box(0.5, 0.1, 0.03, 3.25, H - 0.42, V, C.creme, DRY);
    g.box(0.5, 0.1, 0.03, -3.25, H - 0.42, V, C.creme, DRY);
    g.box(0.1, 0.5, 0.03, -3.25, H - 0.62, V, C.creme, DRY);
    // Fensterrahmen
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) {
        g.box(0.07, 0.8, 0.1, s * 2.62 + k * 0.52, 1.2, V + 0.02, C.creme, DRY);
        g.box(1.12, 0.07, 0.12, s * 2.62, 1.58 + k * 0.4, V + 0.03, C.creme, { snow: k < 0 ? 1 : 0 });
      }
    }
    // Eiszapfen an der Zunge
    for (let i = 0; i < 9; i++) g.cone(0.045, -0.16 - ((i * 5) % 4) * 0.08, -1.55 + i * 0.31, H - 0.12, V + 1.88, 0xcfe3f2, DRY, 5);
    // Schlittschuhe und ein vergessener Schal am Haken
    zug(g, [[2.0, 1.15, V + 0.05], [2.0, 1.12, V + 0.16]], 0.03, C.eisen);
    g.box(0.16, 0.75, 0.05, 2.02, 0.4, V + 0.12, 0xb5506a, { rz: 0.06, snow: 0 });
    g.cyl(0.24, 0.24, 0.12, HALM[0], H + 0.34, HALM[2], C.schwarz, { snow: 0.2 }, 12);
  },
  parts: [
    ...([-1, 1] as const).map((s) => ({
      name: s < 0 ? 'türL' : 'türR', at: [s * TÜR, 0.06, V - 0.05] as const,
      draw: (g: Parameters<Model['base']>[0]) => {
        g.box(TÜR - 0.02, SCHEITEL - 0.08, 0.1, (-s * TÜR) / 2, 0, 0, 0x8a2f28, DRY);
        for (const y of [0.35, 1.65]) g.box(TÜR - 0.1, 0.12, 0.05, (-s * TÜR) / 2, y, 0.06, C.messing, DRY);
        g.torus(0.13, 0.03, -s * (TÜR - 0.25), 1.05, 0.09, C.messing, DRY);
        pfötchen(g, (-s * TÜR) / 2, 1.2, 0.056, 0.2, C.creme);
      },
    })),
    {
      name: 'ausguck', at: HALM,
      draw: (g) => {
        // Trinkhalm mit Knick und Spiegel
        const p = [[0, -0.2, 0], [0, 1.6, 0], [0, 1.82, 0.12], [0, 1.94, 0.34], [0, 2.0, 0.85]] as const;
        zug(g, p, 0.17, C.creme);
        for (let i = 0; i < 6; i++) g.torus(0.175, 0.04, 0, 0.2 + i * 0.25, 0, C.rot, { rx: Math.PI / 2 + 0.3, snow: 0 });
        for (let i = 0; i < 4; i++) g.torus(0.185, 0.025, 0, 1.62 + i * 0.09, 0.03 + i * 0.09, C.creme, { rx: Math.PI / 2 - i * 0.35, snow: 0 });
        g.cyl(0.21, 0.21, 0.1, 0, 1.96, 0.88, C.eisen, { rx: Math.PI / 2, snow: 0 }, 12);
        g.cyl(0.15, 0.15, 0.02, 0, 2.0, 0.945, 0x9fc4d8, { rx: Math.PI / 2, snow: 0, glow: 0.3 }, 12);
      },
    },
  ],
  pose: (s) => ({ türL: { ry: -1.75 * s.tür }, türR: { ry: 1.75 * s.tür }, ausguck: { ry: s.ausguck } }),
  lamps: [
    // Schein durch die offene Tür. Drinnen gilt `schutzLicht`.
    { x: 0, y: 1, z: V + 1.1, r: 3.4, color: 0xffa04a, power: 0.4 },
    { x: -1.2, y: 2, z: V + 1.2, r: 4.6, color: 0xffb765, power: 0.7 },
  ],
  windows: [-2.62, 2.62].map((x, i) => windowAt(x, 1.58, V + 0.012, 0, 1, 0.76, [KIND.familie, KIND.leser][i]!)),
  signs: [{ text: 'SCHUTZRAUM\nTee ab fünf', w: 2.3, h: 0.62, o: { bg: '#f3e9d3', fg: '#2d5f8f', px: 128 }, at: [2.62, H - 0.42 + 0.02 - 0.05, V + 0.03], ry: 0 }],
  smokes: [],
};
