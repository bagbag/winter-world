import * as THREE from 'three';
import { clamp, lerp, makeRng, noise2, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { polster } from '../../einrichtung.ts';
import type { InteriorPlan } from '../../contract.ts';
import type { Pose } from '../../model.ts';
import { BLOWN, DISH, PIVOT, blasgang } from './gang.ts';
import { gesicht, miene } from './gesicht.ts';
import { GROSS, KLEIN, höhe, type Blase } from './pusten.ts';
import { DRY, F, WARE, bauble, dab, flake, flow, lathe, ring, tube, turned, zone, type GlassModel, type P2, type V3 } from './kit.ts';

/**
 * Perles Glasbläserei: ein liegender Blumentopf, die Öffnung ist die Schauseite.
 * Nebenan steht der Große Ofen, ein umgedrehter Blumentopf. Es war ein Zweierpack.
 */
export type BlaesereiState = {
  /** Sekunden, dreht Tisch und Wiege */
  readonly time: number;
  /** Fortschritt der Kugel an der Pfeife, 0…1. null: Perle bläst gerade nicht */
  readonly gang: number | null;
  /** laufende Nummer dieser Kugel; jede hundertste bekommt eine Flocke */
  readonly nummer: number;
  /** Kugeln im Regal, 0…REGAL */
  readonly regal: number;
  /** Bemalung auf dem Drehteller, 0…1 */
  readonly pinsel: number;
  /** Jemand hat die Kugel angetippt */
  readonly blase: Blase | null;
  /** Wohin ihr Gesicht schaut, vom Vorplatz aus gerechnet */
  readonly zu: number;
  readonly ruhig: boolean;
};

/* Der Topf: Achse entlang z, Mitte auf Höhe CY */
const CY = 1.5, BACK = -4.4, FRONT = 3.7, LIP = 2.1, FLOOR = 0.2, HALF = Math.PI / 2 + 0.3;
const outer = (z: number) => 4.35 + ((z - BACK) / (FRONT - BACK)) * 1.25;
const inner = (z: number) => outer(z) - 0.38;
const shell = (g: Geo, p: readonly P2[], color: number, o = {}, seg = 30) => {
  const q = lathe(p, seg, HALF);
  g.add(q, 0, CY, 0, 1, 1, 1, color, { rx: Math.PI / 2, ...o });
  q.dispose();
};
/** Höhe der Innenwand über x, z */
const vault = (x: number, z: number) => CY + Math.sqrt(Math.max(0, inner(z) ** 2 - x * x));

const TIP = 2.3, OVEN: V3 = [-2.7, 0, -1.55];
const FORM: V3 = [PIVOT[0] + TIP + BLOWN - 0.03, FLOOR, PIVOT[2]];
const BENCH: V3 = [2.6, FLOOR, -0.95], CRADLE: V3 = [BENCH[0] - 0.62, 1.42, BENCH[2] + 0.02];

/* Vorplatz */
const TISCH: V3 = [-4.2, 0.12, 5.2], LINSE: V3 = [-6.6, 0, 4.7], KISTE: V3 = [6.35, 0, 4.75];

/* Regal: von unten nach oben, Breite folgt dem Gewölbe */
const ROWS = [[1.0, 6], [1.86, 6], [2.72, 5], [3.55, 5], [4.35, 3]] as const;
const SHELF: readonly V3[] = ROWS.flatMap(([y, n]) => Array.from({ length: n }, (_, i): V3 => [-0.35 + i * 0.68, y + 0.36, -3.5]));
export const REGAL = SHELF.length;
const TINT = [F.gruen, F.rot, F.gold, F.silber, F.blau, F.gruen, F.violett];

/* ---------------------------------------------------------------- Innen */
const HOLZ = { snow: 0, stuff: 'holz' } as const, BLECH = { snow: 0, stuff: 'metall' } as const;
/** Glutloch: von hier leuchtet der Ofen in den Raum und in jedes Glas. */
export const GLUTLOCH: V3 = [OVEN[0], PIVOT[1], OVEN[2] + 2.35];
/** Das Feuer trägt den Raum; die Lampe am Malertisch hilft nur beim Punktezählen. */
export const raumplan: Omit<InteriorPlan, 'at' | 'ry'> = {
  box: { x0: -5.25, x1: 5.25, y0: FLOOR, y1: CY + 5.24, z0: BACK + 0.34, z1: FRONT },
  lights: [
    { kind: 'fenster', at: [0, 3.1, FRONT - 0.02], size: [9.4, 5.8], ry: Math.PI, power: 0.75 },
    { kind: 'ofen', at: GLUTLOCH, color: 0xffa25c, power: 9 },
    { kind: 'ofen', at: [0.25, FLOOR + 0.45, -2.75], color: 0xff7a34, power: 0.4 },
    { kind: 'lampe', at: [DISH[0] + 0.03, FLOOR + 1.7, DISH[2] - 0.14], color: 0xffd6a0, power: 0.75 },
  ],
};
/** Drehkörper mit Farbe je Ecke, bezogen auf den mittleren Ton, mit dem er gezeichnet wird. `ton` bekommt die Lage vor Drehung und Versatz. */
const bemalt = (q: THREE.BufferGeometry, mittel: number, ton: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry => {
  const p = q.getAttribute('position'), c = new Float32Array(p.count * 3), m = new THREE.Color(mittel);
  for (let i = 0; i < p.count; i++) { const t = ton(p.getX(i), p.getY(i), p.getZ(i)); c.set([t.r / m.r, t.g / m.g, t.b / m.b], i * 3); }
  return q.setAttribute('color', new THREE.BufferAttribute(c, 3));
};
const WAND = 0x8a5e44, KORB = 0x7e4a38, A = new THREE.Color(), B = new THREE.Color(), RUSS = new THREE.Color(0x241814);
/** Gebrannter Ton, in Ringen von der Töpferscheibe; über dem Ofen und unter der Decke verrußt */
const tonwand = (x: number, y: number, z: number): THREE.Color => {
  const n = noise2(x * 0.9 + 40, y * 0.9 + z * 0.6 + 40), ring = noise2(z * 3.1 + 60, 2.5), nah = Math.hypot(x - OVEN[0], (z - OVEN[2]) * 0.8);
  return A.set(0xb27c56).lerp(B.set(0x8a573c), 0.6 * n + 0.4 * ring).lerp(RUSS, clamp(smooth(3.4, 0.4, nah) * smooth(1.8, 4.6, y + n) * 0.8 + smooth(3.6, 7, y + n * 1.6) * 0.6));
};
/** Innenhaut, Boden, Ofenkörper und was man besetzt */
export function hülle(g: Geo): void {
  const rng = makeRng(6200), [ox, , oz] = OVEN;
  const haut = (p: readonly P2[], seg = 30) => {
    // Im Drehkörper ist y die Tiefe des Topfs und z zeigt nach unten.
    const q = bemalt(lathe(p, seg, HALF), WAND, (x, y, z) => tonwand(x, CY - z, y));
    g.add(q, 0, CY, 0, 1, 1, 1, WAND, { rx: Math.PI / 2, stuff: 'putz' });
    q.dispose();
  };
  haut(Array.from({ length: 9 }, (_, i): P2 => { const z = FRONT + ((BACK + 0.35 - FRONT) * i) / 8; return [inner(i === 8 ? BACK : z), z]; }));
  haut([3.97, 2.7, 1.4, 0].map((r): P2 => [r, BACK + 0.35]));
  g.box(7.3, 1.4, 0.13, 0, 0.1, BACK + 0.28, 0x8a573c, { stuff: 'putz' });
  // Mörtelbett: Durch die Fugen fiele sonst der Blick auf die Glut der Straße
  for (let k = 0; k < 8; k++) { const z = -3.6 + k * 0.92; g.box(2 * inner(z) - 0.7, 0.024, 0.92, 0, FLOOR - 0.012, z, 0x3a2820, { stuff: 'stein' }); }
  // Bodenplatten, vor dem Glutloch blank getreten und rußig
  for (let i = 0; i < 12; i++) for (let k = 0; k < 8; k++) {
    const x = -4.85 + i * 0.88 + (k % 2) * 0.22, z = -3.6 + k * 0.92, d = Math.hypot(x - ox, z - 1.4);
    if (Math.abs(x) > inner(z) - 0.62) continue;
    g.box(0.84, 0.03, 0.88, x, FLOOR - 0.005 + rng() * 0.01, z, rng.pick(d < 1.5 ? [0x5c3d30, 0x6b4636] : [0x8c5640, 0x7d4c38, 0x9a6448]), { stuff: 'stein' });
  }
  // Ofen: Bienenkorb aus Ziegeln, über dem Glutloch schwarz
  const korb = bemalt(lathe([[1.72, FLOOR], [1.76, 0.7], [1.76, 1.15], [1.7, 1.6], [1.62, 1.95], [1.44, 2.32], [1.2, 2.65], [0.62, 3.05], [0.5, 3.2]], 24), KORB, (x, y, z) => {
    const n = noise2(Math.atan2(x, z) * 3 + 20, y * 2);
    return A.set(0x9c5a42).lerp(B.set(0x7a4432), n).lerp(RUSS, clamp(smooth(0.9, 0.2, Math.abs(x)) * smooth(1.4, 2.1, y) * smooth(3.4, 2.2, y) * (z > 0 ? 0.85 : 0) + smooth(2.4, 3.2, y) * 0.5));
  });
  g.add(korb, ox, 0, oz, 1, 1, 1, KORB, { stuff: 'mauer' });
  korb.dispose();
  g.cyl(0.36, 0.42, 2.6, ox, 3.1, oz, F.eisen, { stuff: 'metall' }, 12);
  // Schornstein, soweit er innen zu sehen ist: links schneidet ihn die Wölbung früher ab
  g.cyl(0.73, 0.73, 0.3, ox, 4.5, oz, F.ziegel, { stuff: 'mauer' }, 14);
  for (const [von, bis, hoch] of [[-0.6, -0.3, 0.4], [-0.3, 2.8, 0.62]] as const) {
    const rest = new THREE.CylinderGeometry(0.73, 0.73, hoch, 8, 1, true, von, bis - von).toNonIndexed();
    g.add(rest, ox, 4.79 + hoch / 2, oz, 1, 1, 1, F.ziegel, { stuff: 'mauer' });
    rest.dispose();
  }
  // Hocker mit Kissen: Hier sitzt, wer malt
  g.at(DISH[0], FLOOR, DISH[2], 0, () => {
    g.cyl(0.26, 0.22, 0.42, 0.25, 0, 1.12, F.holz, { stuff: 'holz' }, 10);
    g.cyl(0.3, 0.3, 0.1, 0.25, 0.42, 1.12, WARE.band, { stuff: 'stoff' }, 12);
  });
}
/** Werkstatt im Topf, nur durch die offene Front zu sehen */
export function innen(g: Geo): void {
  const [ox, , oz] = OVEN;
  // Aufhängung der Randkugeln, Haken in der Tonwand
  [-4.35, -3.5, -2.55, -1.5, 1.5, 2.6, 3.5, 4.35].forEach((x, i) => {
    const r = [0.27, 0.2, 0.3, 0.22][(i * 3) % 4]!, l = [0.62, 0.95, 0.5, 0.8][(i * 3) % 4]!, y = vault(x, 3.35);
    g.beam([x, y + 0.05, 3.35], [x, y - l + r * 1.3, 3.35], 0.012, F.kreme, DRY);
    g.ball(0.045, x, y - 0.03, 3.35, F.messing, DRY, 6);
  });
  // Glutloch, Aschentür
  const mz = oz + 1.72, my = PIVOT[1];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.box(0.3, 0.26, 0.42, ox + Math.cos(a) * 0.68, my + Math.sin(a) * 0.68 - 0.13, mz + 0.02, i % 2 ? 0x8a4c38 : 0x6e3c2e, { rz: a, stuff: 'stein' });
  }
  // Hinten dunkelrot, nach unten zur Glut hin gelb; davor liegt das Glas im Hafen
  for (const [r, y, z, c, k] of [[0.57, 0, 0.1, 0xb8300c, -0.6], [0.45, -0.07, 0.115, 0xff5a18, -0.8], [0.3, -0.16, 0.13, 0xff9a3a, -1.1]] as const) g.cyl(r, r, 0.14, ox, my + y - 0.07, mz + z, c, { rx: Math.PI / 2, glow: k }, 16);
  turned(g, [[0.12, 0], [0.2, 0.05], [0.24, 0.2], [0.21, 0.2], [0, 0.17]], ox + 0.02, my - 0.42, mz + 0.24, 0x5a2a1c, { stuff: 'stein' }, 10);
  for (let i = 0; i < 9; i++) g.ball(0.07, ox - 0.36 + i * 0.09, my - 0.46 + Math.abs(i - 4) * 0.035, mz + 0.22, i % 3 === 1 ? 0x2a1612 : 0xff7a2a, { glow: i % 3 === 1 ? 0 : -1.3, ry: i }, 5);
  g.box(0.74, 0.36, 0.12, ox, 0.24, mz + 0.06, F.eisen, BLECH);
  for (let i = 0; i < 4; i++) g.box(0.1, 0.2, 0.03, ox - 0.246 + i * 0.164, 0.32, mz + 0.125, 0xff5a1a, { snow: 0, glow: -1.8 });
  // Offene Ofentür am Scharnier, Thermometer
  g.cyl(0.6, 0.6, 0.07, ox - 1.28, my - 0.035, mz + 0.36, F.eisen, { rx: Math.PI / 2, ry: -0.75, snow: 0 }, 16);
  g.beam([ox - 1.45, my - 0.1, mz + 0.3], [ox - 1.02, my - 0.1, mz + 0.72], 0.03, F.messing, DRY);
  g.box(0.16, 0.7, 0.04, ox + 1.12, 1.5, oz + 1.18, F.kreme, { ry: 0.75, snow: 0 });
  g.box(0.05, 0.5, 0.05, ox + 1.14, 1.58, oz + 1.2, WARE.band, { ry: 0.75, snow: 0 });
  // Manschetten am Rohr und am Schornstein
  for (const y of [3.4, 4.3]) g.cyl(0.45, 0.45, 0.12, ox, y, oz, F.messing, DRY, 12);
  // Pfeifenständer mit Reservepfeifen und nassem Eimer
  g.at(-4.55, FLOOR, 1.35, 0.35, () => {
    g.box(1.1, 0.12, 0.5, 0, 0, 0, F.holzDunkel, HOLZ);
    for (const s of [-0.494, 0.494]) g.box(0.1, 1.5, 0.1, s, 0.1, 0, F.holzDunkel, HOLZ);
    for (const y of [0.7, 1.4]) g.box(1.1, 0.09, 0.14, 0, y, 0, F.holz, HOLZ);
    for (let i = 0; i < 4; i++) {
      const x = -0.33 + i * 0.22;
      g.beam([x, 0.12, 0.22], [x, 2.05 - (i % 2) * 0.2, 0.04], 0.026, F.stahl, BLECH);
      g.beam([x, 1.62 - (i % 2) * 0.2, 0.077], [x, 2.07 - (i % 2) * 0.2, 0.04], 0.04, F.holzHell, HOLZ);
      g.ball(0.055, x, 0.14, 0.22, [0xff7a2a, F.gruen, F.gruen, F.silber][i]!, { snow: 0, glow: i ? 0 : -1.2 }, 7);
    }
  });
  turned(g, [[0.24, 0], [0.32, 0.45], [0.29, 0.45], [0.28, 0.36], [0, 0.36]], -3.95, FLOOR, 3.05, F.stahl, BLECH, 12);
  // Gabel für die Pfeife, Holzform mit Mulde, Marmorplatte zum Rollen
  g.box(0.5, 0.1, 0.4, -1.15, FLOOR, PIVOT[2], F.eisen, BLECH);
  g.beam([-1.15, FLOOR, PIVOT[2]], [-1.15, PIVOT[1] - 0.2, PIVOT[2]], 0.04, F.eisen, BLECH);
  for (const s of [-1, 1]) g.beam([-1.15, PIVOT[1] - 0.22, PIVOT[2]], [-1.15, PIVOT[1] + 0.02, PIVOT[2] + s * 0.14], 0.035, F.messing, DRY);
  turned(g, [[0.62, 0], [0.66, 0.36], [0.56, 0.4], [0.42, 0.24], [0, 0.16]], FORM[0], FORM[1], FORM[2], F.holz, DRY, 18);
  for (const y of [0.08, 0.26]) turned(g, [[0.655, y], [0.665, y + 0.05]], FORM[0], FORM[1], FORM[2], F.messing, DRY, 18);
  g.box(1.15, 0.6, 0.6, -0.55, FLOOR, 0.35, F.eisen, BLECH);
  g.box(1.3, 0.1, 0.72, -0.55, FLOOR + 0.6, 0.35, 0xb9b2a8, { stuff: 'stein' });
  g.beam([-0.9, 0.93, 0.3], [-0.35, 0.93, 0.5], 0.025, F.stahl, BLECH);
  g.beam([-0.9, 0.93, 0.44], [-0.35, 0.93, 0.36], 0.025, F.stahl, BLECH);
  g.ball(0.035, -0.62, 0.94, 0.4, F.messing, DRY, 6);

  // Perles Kakao, neben tausend Grad der einzige lauwarme Gegenstand
  g.cyl(0.1, 0.085, 0.17, -0.1, 0.9, 0.15, F.blau, DRY, 10);
  g.cyl(0.085, 0.085, 0.015, -0.1, 1.065, 0.15, 0x5b3320, DRY, 10);

  // Regal
  for (const [y, n] of ROWS) {
    const w = n * 0.68 + 0.12;
    g.box(w, 0.07, 0.62, -0.69 + w / 2, y - 0.03, -3.55, F.holz, HOLZ);
    g.box(w, 0.1, 0.04, -0.69 + w / 2, y - 0.02, -3.22, F.holzHell, HOLZ);
    for (let i = 0; i < n; i++) g.cyl(0.13, 0.15, 0.05, -0.35 + i * 0.68, y + 0.04, -3.5, F.kork, DRY, 7);
  }
  for (const x of [-0.69, 1.35, 2.62]) g.box(0.09, x > 2 ? 3.4 : 4.4, 0.5, x, FLOOR, -3.62, F.holzDunkel, HOLZ);
  // Kühlofen unterm Regal: Glas mag es langsam
  g.box(1.5, 0.68, 0.62, 0.25, FLOOR, -3.42, F.eisen, BLECH);
  for (let i = 0; i < 2; i++) {
    g.box(0.6, 0.44, 0.05, -0.08 + i * 0.68, FLOOR + 0.12, -3.1, 0x4a5058, DRY);
    g.box(0.36, 0.1, 0.05, -0.08 + i * 0.68, FLOOR + 0.34, -3.07, 0xff7a34, { snow: 0, glow: -0.9 });
    g.ball(0.04, 0.12 + i * 0.68, FLOOR + 0.22, -3.05, F.messing, DRY, 6);
  }
  // Leiter ans Regal
  for (const s of [-0.2, 0.2]) g.beam([3.35 + s, FLOOR, -2.55], [3.05 + s, 3.7, -3.3], 0.035, F.holzHell, HOLZ);
  for (let i = 1; i < 9; i++) g.beam([3.12 - i * 0.032, FLOOR + i * 0.4, -2.55 - i * 0.086], [3.58 - i * 0.032, FLOOR + i * 0.4, -2.55 - i * 0.086], 0.025, F.holz, HOLZ);

  // Versilbern: Wanne, Flaschen, Wiege, Trockenbrett
  g.at(BENCH[0], FLOOR, BENCH[2], 0, () => {
    g.box(2.5, 0.1, 0.95, 0, 0.66, 0, F.holz, HOLZ);
    for (const x of [-1.1, 1.1]) for (const z of [-0.36, 0.36]) g.box(0.12, 0.66, 0.12, x, 0, z, F.holzDunkel, HOLZ);
    g.box(2.2, 0.06, 0.8, 0, 0.2, 0, F.holzDunkel, HOLZ);
    for (const s of [-1, 1]) {
      g.box(0.08, 0.75, 0.1, -0.62 + s * 0.56, 0.74, 0.02, F.messing, DRY);
      g.box(0.3, 0.05, 0.3, -0.62 + s * 0.56, 0.75, 0.02, F.messing, DRY);
    }
    turned(g, [[0.4, 0], [0.47, 0.2], [0.42, 0.2], [0.38, 0.12], [0, 0.12]], 0.42, 0.76, 0.02, F.kreme, DRY, 16);
    g.cyl(0.39, 0.39, 0.02, 0.42, 0.89, 0.02, 0xf2f6f8, { snow: 0 }, 16);
    [[1.0, 0.2, F.blau], [1.05, -0.2, 0x6b3f22], [0.85, -0.3, F.gruen]].forEach(([x, z, c]) => {
      turned(g, [[0.11, 0], [0.12, 0.26], [0.045, 0.36], [0.045, 0.46]], x!, 0.76, z!, c!, DRY, 10);
      g.cyl(0.05, 0.04, 0.07, x!, 1.21, z!, F.kork, DRY, 7);
      g.box(0.14, 0.12, 0.01, x!, 0.85, z! + 0.12, F.kreme, DRY);
    });
    // Handtuch
    g.box(0.4, 0.42, 0.03, 0.55, 0.3, 0.49, F.kreme, { stuff: 'stoff' });
    g.box(0.41, 0.05, 0.05, 0.55, 0.36, 0.49, WARE.band, DRY);
    for (let i = 0; i < 4; i++) g.cyl(0.018, 0.018, 0.22, -0.8 + i * 0.5, 0.24, -0.1, F.stahl, BLECH, 5);
  });

  // Malertisch: Farbtöpfe, Pinselglas, Lampe, Musterkarte
  g.at(DISH[0], FLOOR, DISH[2], 0, () => {
    g.cyl(0.95, 0.95, 0.09, 0, 0.6, 0, F.holzHell, HOLZ, 20);
    g.cyl(0.12, 0.16, 0.6, 0, 0, 0, F.holzDunkel, HOLZ, 9);
    g.cyl(0.5, 0.55, 0.07, 0, 0, 0, F.holzDunkel, HOLZ, 14);
    [F.rot, WARE.holz, WARE.papier, F.kreme, WARE.salz].forEach((c, i) => {
      const a = 2.5 + i * 0.52, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
      g.cyl(0.09, 0.08, 0.15, x, 0.69, z, F.stahl, BLECH, 10);
      g.cyl(0.08, 0.08, 0.02, x, 0.835, z, c, DRY, 10);
      g.box(0.03, 0.09, 0.02, x + 0.04, 0.74, z + 0.085, c, DRY);
    });
    g.cyl(0.11, 0.09, 0.2, 0.66, 0.69, 0.25, F.kreme, DRY, 10);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3, t: V3 = [0.66 + Math.cos(a) * 0.12, 1.12 + (i % 2) * 0.07, 0.25 + Math.sin(a) * 0.12];
      g.beam([0.66 + Math.cos(a) * 0.04, 0.72, 0.25 + Math.sin(a) * 0.04], t, 0.013, F.holz, HOLZ);
      g.ball(0.028, t[0], t[1] + 0.02, t[2], TINT[i]!, { snow: 0, sy: 1.7 }, 6);
    }
    tube(g, [[0.3, 0.69, -0.7], [0.32, 1.5, -0.75], [0.2, 1.95, -0.5], [0.05, 2.0, -0.2]], 0.025, F.messing, DRY, 12, 6);
    turned(g, [[0.24, -0.16], [0.1, 0.02], [0.04, 0.06]], 0.03, 1.98, -0.14, F.gruen, DRY, 12);
    g.ball(0.085, 0.03, 1.82, -0.14, 0xffd9a0, { snow: 0, glow: 2.4 }, 8);
  });
  // Die Hundertste: Vitrine für das beste Stück, Kissen und Sockel
  g.at(1.75, FLOOR, 3.05, 0, () => {
    g.box(0.5, 0.66, 0.51, 0, 0, 0, F.holzDunkel, HOLZ);
    g.box(0.6, 0.07, 0.6, 0, 0.66, 0, F.messing, DRY);
    g.ball(0.26, 0, 0.77, 0, WARE.band, { snow: 0, sy: 0.35 }, 12);
    flake(g, 0.2, 0, 1.17, 0, 0xffffff, DRY);
  });
  unordnung(g);
}
/** Spuren eines Arbeitstags bei tausend Grad */
function unordnung(g: Geo): void {
  const r = makeRng(99), [ox] = OVEN;
  // Schiefertafel mit Perles Strichliste: neunundneunzig. Den nächsten Strich macht sie nie.
  g.at(3.86, 1.72, -1.7, -0.9, () => {
    g.box(1.0, 1.2, 0.06, 0, 0, 0, F.holzDunkel, HOLZ);
    g.box(0.88, 1.08, 0.02, 0, 0.06, 0.03, 0x20262a, { stuff: 'stein' });
    for (let i = 0; i < 20; i++) {
      const x = -0.33 + (i % 4) * 0.215, y = 0.95 - Math.floor(i / 4) * 0.2;
      for (let k = 0; k < 4; k++) g.box(0.012, 0.13, 0.006, x + k * 0.034 - 0.05, y - 0.02, 0.05, F.kreme, { rz: r.range(-0.1, 0.1) });
      if (i < 19) g.box(0.17, 0.012, 0.006, x, y + 0.04, 0.052, F.kreme, { rz: 0.5 });
    }
  }, 0.82);
  // Scheite neben dem Ofen, Asche vor der Tür, ein Hitzehandschuh, der schon bessere Tage hatte
  for (const [x, y, z, a] of [[-4.55, 0.13, -0.2, 0.2], [-4.6, 0.13, 0.12, 0.05], [-4.56, 0.37, -0.04, 0.35]] as const) g.beam([x - 0.4, FLOOR + y, z], [x + 0.35, FLOOR + y, z + a], 0.12, y > 0.2 ? 0x7a5434 : 0x694428, HOLZ);
  g.ball(0.5, ox + 0.12, FLOOR, 0.62, 0x7d746e, { sy: 0.14, sz: 0.6, stuff: 'stein' }, 8);
  for (let i = 0; i < 5; i++) g.ball(0.025, ox + r.range(-0.25, 0.4), FLOOR + 0.06, 0.62 + r.range(-0.12, 0.2), 0xff6a20, { glow: 1.6 }, 4);
  polster(g, 0.2, 0.09, 0.32, -0.95, FLOOR + 0.7, 0.18, 0x8a5a3a, { ry: 0.7 });
  polster(g, 0.08, 0.08, 0.16, -0.83, FLOOR + 0.7, 0.04, 0x3a2620, { ry: 1.5 });
  // Zusammengekehrte Scherben, der Besen wartet auf den, der ihn weggestellt hat
  for (let i = 0; i < 12; i++) g.cyl(0.02, 0.06 + r() * 0.05, 0.03, 0.95 + r.range(-0.28, 0.28), FLOOR + 0.03 + r() * 0.05, -2.2 + r.range(-0.2, 0.2), TINT[i % 7]!, { rx: r.range(-0.7, 0.7), rz: r.range(-0.7, 0.7) }, 3);
  g.beam([1.45, FLOOR + 0.2, -2.35], [1.62, FLOOR + 1.75, -3.12], 0.026, F.holzHell, HOLZ);
  g.cone(0.2, 0.36, 1.43, FLOOR, -2.3, WARE.holz, { sz: 0.5, rx: -0.25, stuff: 'latten' }, 8);
}

/** Vorplatz, Rückseite und Lichterbogen */
function aussen(g: Geo): void {
  const rng = makeRng(6200);
  // Scherbenpflaster: Ton mit ein paar bunten Splittern
  const laid: [number, number][] = [];
  for (let i = 0; i < 260; i++) {
    const a = (rng() - 0.5) * 2.9, r = 2.2 + rng() * 3.2, x = Math.sin(a) * r, z = 2.1 + Math.cos(a) * r;
    if (z < 3.98 || laid.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.66)) continue;
    laid.push([x, z]);
    g.cyl(0.2 + rng() * 0.13, 0.24 + rng() * 0.13, 0.05, x, 0.095 + rng() * 0.012, z, rng() < 0.16 ? TINT[Math.floor(rng() * 7)]! : [F.ton, F.tonHell, 0x9a5238, F.fuge][Math.floor(rng() * 4)]!, { ry: rng() * 6, snow: 0.3 }, 5);
  }
  // Draußen links: „2. Wahl“ und die Linse für den Leuchtturm
  g.at(...TISCH, 0.35, () => {
    g.box(1.7, 0.09, 0.7, 0, 0.62, 0, F.holzHell, { snow: 0.15 });
    for (const x of [-0.7, 0.7]) for (const s of [-1, 1]) g.beam([x, 0, s * 0.3], [x, 0.64, -s * 0.2], 0.045, F.holzDunkel, DRY);
    for (const x of [-0.55, 0, 0.55]) ring(g, 0.12, x, 0.73, 0, F.kork, { rx: Math.PI / 2, snow: 0 });
  });
  g.at(...LINSE, 0.5, () => {
    g.box(1.0, 0.3, 0.6, 0, 0, 0, F.holz, { snow: 0.2 });
    for (const s of [-1, 1]) g.beam([s * 0.42, 0.3, 0], [s * 0.72, 1.12, 0], 0.05, F.messing, DRY);
    g.torus(0.72, 0.07, 0, 1.08, 0, F.messing, { snow: 0.4 });
    g.box(0.44, 0.3, 0.02, 0.25, 0.02, 0.32, F.kreme, { snow: 0, rz: -0.06 });
    g.box(0.05, 0.16, 0.03, 0.12, 0.09, 0.328, WARE.band, DRY);
    g.box(0.13, 0.05, 0.03, 0.12, 0.24, 0.328, WARE.band, DRY);
    for (let i = 0; i < 2; i++) g.box(0.17, 0.025, 0.03, 0.32, 0.14 + i * 0.07, 0.328, F.dunkel, DRY);
  });
  // Draußen rechts: Scherbenkiste, Besen, Fernrohr auf dem Dreibein
  g.at(...KISTE, -0.4, () => {
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      g.box(1.5, 0.26, 0.07, 0, 0.06 + i * 0.29, s * 0.5, i % 2 ? F.holz : F.holzHell, { snow: 0.1 });
      g.box(0.07, 0.25, 0.92, s * 0.72, 0.06 + i * 0.29, 0, i % 2 ? F.holzHell : F.holz, { snow: 0.1 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.12, 0.95, 0.12, x * 0.7, 0, z * 0.48, F.holzDunkel, { snow: 0.3 });
    g.box(1.36, 0.5, 0.92, 0, 0.06, 0, F.dunkel, DRY);
    g.beam([1.0, 0.02, 0.35], [0.82, 1.9, 0.1], 0.03, F.holzHell, DRY);
    g.cone(0.22, -0.4, 0.995, 0.42, 0.33, WARE.holz, { snow: 0, sz: 0.5 }, 8);
  });
  g.at(3.7, 0.12, 5.7, 0, () => {
    for (let i = 0; i < 3; i++) g.beam([Math.sin(i * 2.1) * 0.4, 0, Math.cos(i * 2.1) * 0.4], [0, 0.98, 0], 0.03, F.holzDunkel, DRY);
    g.beam([0, 0.94, -0.4], [0, 1.08, 0.34], 0.075, F.messing, DRY);
    g.beam([0, 1.05, 0.2], [0, 1.13, 0.62], 0.1, F.gruen, DRY);
    g.ball(0.06, 0, 0.98, 0, F.messing, DRY, 7);
  });
  // Butzenscheibe im Abflussloch des Topfs
  g.torus(0.56, 0.09, 0, CY + 0.9, BACK - 0.02, F.kreme, { snow: 0.3 });
  g.cyl(0.54, 0.54, 0.06, 0, CY + 0.87, BACK - 0.02, 0xffa552, { rx: Math.PI / 2, snow: 0, glow: 1.4 }, 16);
  for (let i = 0; i < 3; i++) g.beam([Math.cos(i * 1.047) * 0.54, CY + 0.9 + Math.sin(i * 1.047) * 0.54, BACK - 0.07], [-Math.cos(i * 1.047) * 0.54, CY + 0.9 - Math.sin(i * 1.047) * 0.54, BACK - 0.07], 0.025, F.eisen, DRY);
  // Holzstapel hinten, Schneewülste an den Flanken
  for (let i = 0; i < 12; i++) {
    const row = i < 5 ? 0 : i < 9 ? 1 : 2, k = row === 0 ? i : row === 1 ? i - 5 : i - 9;
    g.cyl(0.19, 0.19, 1.3, -6.05 + row * 0.03 + 0.08, 0.17 + row * 0.33 - 0.65, -2.9 + k * 0.4 + row * 0.2, i % 3 ? F.holz : F.holzHell, { rz: Math.PI / 2, snow: 0.5 }, 8);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.ball(0.7, s * (5.35 + i * 0.12 + (s < 0 ? 0 : 0.1)), -0.12, -4.1 + i * 1.25, F.schnee, { sy: 0.45, sz: 1.5 }, 9);
  // Lichter auf dem Wulst
  for (let i = 0; i < 25; i++) {
    const a = (i / 24 - 0.5) * 3.3, r = outer(FRONT) + 0.2;
    g.ball(0.085, Math.sin(a) * r, CY + Math.cos(a) * r, FRONT + 0.05, i % 2 ? F.warm : 0xffe3b8, { snow: 0, glow: -0.9 }, 7);
  }
  // Schildkette
  for (const s of [-1, 1]) g.beam([s * 1.95, 6.95, FRONT + 0.04], [s * 1.75, 7.3, FRONT - 0.1], 0.025, F.messing, DRY);
  g.box(4.5, 0.86, 0.1, 0, 6.28, FRONT + 0.05, F.holzDunkel, { snow: 0.6 });
}

const STUMM: Readonly<Record<string, Pose>> = Object.fromEntries(gesicht.map((p) => [p.name, { show: false }]));
export const blaeserei: GlassModel<BlaesereiState> = {
  name: 'Glasbläserei Perle',
  area: { x0: -7.6, x1: 7.7, z0: -5.1, z1: 7.9, top: 11.3 },
  base: (g) => {
    // Topf: Wand, Boden, Wulst, Lippe. Innenseite, Platten und Ofen zeichnet `hülle`.
    shell(g, [[outer(BACK), BACK], [outer(LIP), LIP]], F.ton);
    shell(g, [[0, BACK], [outer(BACK), BACK]], F.ton);
    const R = outer(FRONT) + 0.32;
    shell(g, [[outer(LIP) - 0.05, LIP], [R - 0.08, LIP]], F.tonHell);
    shell(g, [[R - 0.08, LIP], [R, LIP + 0.1], [R, FRONT - 0.12], [R - 0.1, FRONT]], F.tonHell);
    shell(g, [[R - 0.1, FRONT], [inner(FRONT), FRONT]], F.tonHell);
    // Unter der Mitte schließt die Rückwand gerade ab.
    g.box(8.24, 1.6, 0.2, 0, -0.1, BACK + 0.105, F.ton);
    // Kremfarbene Streifen am Wulst
    for (const z of [LIP + 0.22, FRONT - 0.42]) shell(g, [[R + 0.012, z], [R + 0.012, z + 0.14]], F.kreme);
    // Boden und Keilsteine, damit der Topf nicht wegrollt
    g.box(11.2, 0.5, FRONT - BACK - 0.5, 0, FLOOR - 0.5, (FRONT + BACK) / 2 + 0.21, 0x8f5a40, DRY);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const z = BACK + 0.75 + i * 1.62;
      g.box(1.0, 0.75 - i * 0.03, 1.5, s * (outer(z) + 0.05), -0.12, z, i % 2 ? F.ziegel : F.ziegelDunkel, { ry: s * 0.154, snow: 0.8 });
    }
    // Vorplatz: Halbkreis aus Scherbenpflaster
    g.cyl(5.7, 5.8, 0.24, 0, -0.12, 2.1, 0x8b6a58, { snow: 0.35 }, 30);
    // Schornstein über dem Dach
    const [ox, , oz] = OVEN;
    const top = CY + Math.sqrt(outer(oz) ** 2 - ox * ox);
    g.cyl(0.62, 0.7, 2.15, ox, top - 0.6, oz, F.ziegel, { snow: 0.3 }, 12);
    g.cyl(0.78, 0.78, 0.2, ox, top + 1.5, oz, F.fuge, {}, 12);
    turned(g, [[0.5, 0], [0.38, 0.75], [0.5, 0.75], [0.5, 0.95]], ox, top + 1.7, oz, F.ton, { snow: 0.2 }, 12);
    // Sockel der Christbaumspitze
    const sy = CY + outer(0.9);
    g.cyl(0.5, 0.75, 0.5, 0, sy - 0.18, 0.9, F.messing, { snow: 0.2 }, 14);
  },
  glass: (g) => {
    // Christbaumspitze als Firmenzeichen
    const sy = CY + outer(0.9) + 0.25;
    const lit = { snow: 1, glow: 0.3 };
    turned(g, flow([[0.2, 0], [0.32, 0.1], [0.68, 0.4], [0.8, 0.82], [0.66, 1.24], [0.32, 1.5], [0.24, 1.64]], 16), 0, sy, 0.9, F.gruen, lit, 28);
    turned(g, flow([[0.24, 1.6], [0.43, 1.8], [0.5, 2.04], [0.42, 2.28], [0.2, 2.48]], 12), 0, sy, 0.9, F.rot, lit, 24);
    turned(g, [[0.2, 2.44], [0.15, 2.7], [0.08, 3.4], [0.0, 4.0]], 0, sy, 0.9, F.gold, lit, 14);
    // Kugeln am Rand der Öffnung
    [-4.35, -3.5, -2.55, -1.5, 1.5, 2.6, 3.5, 4.35].forEach((x, i) => {
      const r = [0.27, 0.2, 0.3, 0.22][(i * 3) % 4]!, l = [0.62, 0.95, 0.5, 0.8][(i * 3) % 4]!;
      bauble(g, r, x, vault(x, 3.35) - l, 3.35, [F.rot, F.gold, F.gruen, F.silber, F.blau][(i * 2) % 5]!, DRY, 14);
    });
  },
  detail: aussen,
  clear: (g) => {
    // Hundertste Kugel, Linse, gerade geblasene Rohlinge auf dem Trockenbrett
    g.ball(0.36, 1.75, FLOOR + 1.17, 3.05, 0xd6efe2, DRY, 18);
    g.at(...LINSE, 0.5, () => g.ball(0.69, 0, 1.08, 0, 0xbfe6d6, { snow: 0, sz: 0.24 }, 22));
    for (let i = 0; i < 4; i++) g.ball(0.17, BENCH[0] - 0.8 + i * 0.5, FLOOR + 0.55, BENCH[2] - 0.1, 0xc4ead6, DRY, 12);
  },
  parts: [
    {
      name: 'pfeife', at: PIVOT,
      draw: (g) => {
        // Das Mundstück beginnt an den Lippen, der Holzgriff liegt dort, wo ihre Hände hinreichen.
        g.beam([0.18, 0, 0], [TIP, 0, 0], 0.026, F.stahl, DRY);
        g.beam([0.24, 0, 0], [0.8, 0, 0], 0.038, F.holzHell, DRY);
        g.beam([0.16, 0, 0], [0.22, 0, 0], 0.03, F.messing, DRY);
        g.box(0.1, 0.02, 0.084, 0.6, -0.01, 0, WARE.band, DRY);
      },
    },
    { name: 'kugel', at: [PIVOT[0], PIVOT[1], PIVOT[2]], draw: (g) => void g.ball(1, 0, 0, 0, 0xc4ead6, DRY, 28) },
    { name: 'flocke', at: [PIVOT[0], PIVOT[1], PIVOT[2]], draw: (g) => flake(g, 0.55, 0, 0, 0, 0xffffff, DRY) },
    // Halb versilbert: unten schon Spiegel, oben noch Glasgrün
    {
      name: 'wiege', at: CRADLE,
      draw: (g) => {
        turned(g, [[0, -0.4], [0.153, -0.37], [0.283, -0.283], [0.37, -0.153], [0.4, 0]], 0, 0, 0, F.silber, { snow: 0, rx: 0.35 }, 18);
        turned(g, [[0.4, 0], [0.37, 0.153], [0.283, 0.283], [0.153, 0.37], [0, 0.4]], 0, 0, 0, 0x7fb89a, { snow: 0, rx: 0.35 }, 18);
        for (const s of [-1, 1]) g.beam([s * 0.38, 0, 0], [s * 0.56, 0, 0], 0.03, F.gold, DRY);
      },
    },
    {
      name: 'teller', at: [DISH[0], 0.89, DISH[2]],
      draw: (g) => {
        g.cyl(0.34, 0.38, 0.06, 0, 0, 0, F.messing, DRY, 16);
        ring(g, 0.16, 0, 0.08, 0, F.kork, { rx: Math.PI / 2, snow: 0 });
        for (let i = 0; i < 6; i++) g.box(0.03, 0.03, 0.08, Math.sin(i * 1.047) * 0.35, 0.05, Math.cos(i * 1.047) * 0.35, F.eisen, { ry: i * 1.047, snow: 0 });
      },
    },
    { name: 'rohling', at: [DISH[0], 1.4, DISH[2]], draw: (g) => bauble(g, 0.42, 0, 0, 0, F.rot, DRY, 22) },
    ...gesicht,
  ],
  skins: { kugel: 'heiss', wiege: 'glas', rohling: 'glas' },
  heat: (s) => { const h = s.gang === null ? 0 : blasgang(s.gang).heat; return s.blase ? lerp(h, 0.12, s.blase.da) : h; },
  pose: ({ time, gang, nummer, blase, zu, ruhig }) => {
    const dreh = { ry: time * 0.7 }, rest = { wiege: { rx: time * 1.1 }, teller: dreh, rohling: dreh };
    // Ruht die Pfeife, hängt vorn noch ein kleiner Rest Glas.
    const b = gang === null ? { turn: 0, r: KLEIN, heat: 0, long: 0, drop: 0 } : blasgang(gang), da = blase?.da ?? 0;
    const turn = b.turn * (1 - da), long = b.long * (1 - da), drop = b.drop * (1 - da), r = lerp(b.r, blase?.r ?? 0, da), l = TIP + r * (1 + long) * 0.96;
    /** Mitte der Kugel vom Drehpunkt aus, wenn die Pfeife sie hochhält */
    const mitte = (k: number, hebt: number): V3 => { const w = TIP + k * 0.96, y = (höhe(k, PIVOT[1]) - PIVOT[1]) * hebt; return [Math.sqrt(w * w - y * y), y, 0]; };
    const [weit, hoch] = mitte(blase?.r ?? 0, da), kipp = da ? Math.atan2(hoch, weit) : 0, flach = Math.cos(kipp) * l;
    const at: V3 = [Math.cos(turn) * flach, Math.sin(kipp) * l - drop * (PIVOT[1] - FLOOR - BLOWN - 0.17), -Math.sin(turn) * flach];
    const stoß = blase && Number.isFinite(blase.stoß) ? 0.13 * Math.exp(-3.2 * blase.stoß) * Math.sin(12 * blase.stoß) * (ruhig ? 0.3 : 1) : 0;
    const bebt = blase && !ruhig ? blase.bangt * 0.025 * Math.sin(time * 47) : 0, on = r > 0.02 && (gang === null || gang < 0.985 || da > 0);
    return {
      ...rest,
      ...(blase ? miene(blase, at, mitte(GROSS[2], 1), GROSS[2], zu, time, ruhig) : STUMM),
      // Die Pfeife dreht sich, solange das Glas weich ist.
      pfeife: { ry: turn, rx: gang !== null && b.turn === 0 ? Math.sin(time * 2.4) * 0.9 * (1 - b.drop) * (1 - da) : 0, rz: kipp },
      kugel: { x: at[0] + bebt, y: at[1], z: at[2], ry: turn, sx: r * (1 + long) * (1 + stoß), sy: r * (1 - stoß), sz: r * (1 + stoß), show: on },
      flocke: { x: at[0], y: at[1], z: at[2], sx: r, sy: r, sz: r, show: on && gang !== null && nummer % 100 === 0 && b.heat < 0.12 && da === 0 },
    };
  },
  stacks: [
    { name: 'regal', skin: 'glas', near: true, size: REGAL, count: (s) => s.regal, each: (g, i) => bauble(g, 0.23 + ((i * 7) % 5) * 0.018, SHELF[i]![0], SHELF[i]![1] + ((i * 7) % 5) * 0.018 - 0.04, SHELF[i]![2], TINT[(i * 3 + Math.floor(i / 6)) % TINT.length]!, DRY, 11) },
    {
      // Ein Ring nach dem anderen
      name: 'bemalung', skin: 'lack', near: true, size: 6, count: (s) => Math.floor(Math.min(1, Math.max(0, s.pinsel)) * 6 + 1e-6),
      each: (g, i) => {
        const [x, , z] = DISH, y = 1.4;
        if (i === 0) zone(g, 0.42, x, y, z, -0.06, 0.06, F.kreme, DRY, 22);
        else if (i === 1) zone(g, 0.42, x, y, z, 0.42, 0.52, WARE.holz, DRY, 22);
        else if (i === 2) zone(g, 0.42, x, y, z, -0.52, -0.42, WARE.holz, DRY, 22);
        else for (let k = 0; k < 9; k++) dab(g, 0.42, x, y, z, [0, 0.25, -0.25, 0.75][i - 2]!, (k / 9) * Math.PI * 2, 0.045, F.kreme, i === 5 ? 4 : 9);
      },
    },
  ],
  lamps: [
    // Schein auf den Vorplatz. Den Raum beleuchtet sein eigenes Licht, durch den Ton dringt nichts.
    { x: -1.3, y: 1.5, z: 5.7, r: 6, color: 0xff9450, power: 0.85 },
    { x: DISH[0] - 0.4, y: 2, z: 5.6, r: 4, color: 0xffdcb0, power: 0.3 },
  ],
  windows: [],
  signs: [
    { text: 'Glasbläserei Perle', w: 4.3, h: 0.7, o: { bg: '#2b4a3a', px: 110, lamp: 5 }, at: [0, 6.71, FRONT + 0.11], ry: 0 },
    { text: '2. Wahl', w: 0.9, h: 0.26, o: { bg: '#6a432a', px: 160 }, at: [TISCH[0] + 0.37 * 0.343, 0.6, TISCH[2] + 0.37 * 0.94], ry: 0.35 },
    { text: 'Bringt Glück', w: 1.1, h: 0.26, o: { bg: '#6a432a', px: 160 }, at: [KISTE[0] - 0.55 * 0.389, 0.48, KISTE[2] + 0.55 * 0.921], ry: -0.4 },
    { text: '2,99', w: 0.8, h: 0.5, o: { bg: '#f2c94c', fg: '#a01c18', px: 120 }, at: [-2.6, 1.7, BACK - 0.02], ry: Math.PI },
  ],
  smokes: [[OVEN[0], 8.1, OVEN[2]]],
};

/** Zweite Wahl und Scherben: Glas, das nicht rund ist. Gehört in die Nähe. */
export function zweiteWahl(g: Geo): void {
  g.at(...TISCH, 0.35, () => {
    const cap = (x: number, y: number, rz = 0) => {
      g.cyl(0.055, 0.06, 0.07, x, y, 0, F.gold, { snow: 0, rz }, 9);
      ring(g, 0.03, x - Math.sin(rz) * 0.05, y + 0.1, 0, F.gold, DRY);
    };
    // eine Würfelkugel, eine Zwillingskugel, eine Banane
    g.box(0.42, 0.42, 0.42, -0.55, 0.73, 0, F.blau, { snow: 0, ry: 0.5 });
    cap(-0.55, 1.14);
    g.ball(0.2, -0.05, 0.93, 0, F.rot, DRY, 14);
    g.ball(0.17, 0.12, 1.13, 0, F.rot, DRY, 14);
    cap(0.12, 1.28);
    tube(g, Array.from({ length: 6 }, (_, i): V3 => [0.86 - Math.cos(i * 0.42 - 1.05) * 0.36, 1.03 + Math.sin(i * 0.42 - 1.05) * 0.32, 0]), 0.1, F.gold, DRY, 12, 12);
    for (const a of [-1.05, 1.05]) g.ball(0.1, 0.86 - Math.cos(a) * 0.36, 1.03 + Math.sin(a) * 0.32, 0, F.gold, DRY, 12);
    cap(0.68, 1.39);
  });
  const rng = makeRng(77);
  g.at(...KISTE, -0.4, () => {
    for (let i = 0; i < 46; i++) {
      const x = (rng() - 0.5) * 1.25, z = (rng() - 0.5) * 0.82, y = 0.6 + (1 - (Math.abs(x) + Math.abs(z)) * 0.8) * 0.3 * rng();
      g.cyl(0.02, 0.13 + rng() * 0.08, 0.03 + rng() * 0.04, x, y, z, TINT[i % 7]!, { snow: 0, rx: rng() * 1.8 - 0.9, rz: rng() * 1.8 - 0.9, ry: rng() * 6 }, 3);
    }
  });
}
