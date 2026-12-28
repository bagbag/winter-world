import * as THREE from 'three';
import { TAU, makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan, Level, LightPlan } from '../../contract.ts';
import { baum, buch, girlande, kerze, kranz, polster, schleife, zweig } from '../../einrichtung.ts';
import type { V3 } from '../../model.ts';
import { C, bogen, gedreht, leiste, mitTor, platte, put, spitz, stern, wand, zuschnitt, type P2 } from './kit.ts';
import { CHOR, LICHT, SCHIFF, TURMBOGEN } from './kirche.ts';
import { TÜR } from './turm.ts';

/** Was man durch die offene Tür sieht: Turmhalle, Schiff mit Bänken, Chor. Ursprung wie `kirche.ts`. */
const W = 3.22, H = 5.3, PUTZ = 0xe6d8bc, HOLZ = 0x8a5a34, NUSS = 0x5f3b22, TÄFER = 0x5b7a68;
const HALLE = { w: 1.35, z0: SCHIFF.z1 - 0.15, z1: TÜR.z - 0.03, h: 4.3 } as const;
const MITTE = (SCHIFF.z0 + SCHIFF.z1) / 2, LANG = SCHIFF.z1 - SCHIFF.z0 - 0.3, FENSTER = [3, 0, -3], PFEILER = [-1.5, 1.5];
const REIHEN = 6;
export const reihe = (i: number) => 2.35 - i * 1.0;
/** Plätze der Gemeinde, von der dritten Reihe an; vorn sitzt erst jemand, wenn es voll wird. */
export const PLÄTZE: readonly (readonly [x: number, z: number])[] = [3, 2, 4, 1, 5].flatMap((i) => [1.15, -1.15, 1.75, -1.75, 2.4, -2.4].map((x) => [x + ((i * 7) % 3) * 0.05, reihe(i) - 0.05] as const)).slice(0, 16);

/* ------------------------------------------------------------ Lichter */
const KRANZ: V3 = [0, 3.5, 0.6], STERN: V3 = [0, 3.4, -5.3], BAUM: V3 = [2.25, 0.02, -4.4], ALTAR = CHOR.z - 0.7;
const BANKKERZEN: readonly V3[] = [0, 2, 4].flatMap((i) => [-1, 1].map((s): V3 => [s * 0.7, 1.72, reihe(i) + 0.02]));
const LEUCHTER: readonly V3[] = PFEILER.flatMap((z) => [-1, 1].map((s): V3 => [s * (W - 0.36), 2.75, MITTE + z]));
/** `kerzen` und `strom` 0 … 1: wie weit angezündet und eingeschaltet ist; `tür`: wie weit sie offen steht */
export const raumplan = (at: V3, q: number, l: { kerzen: Level; strom: Level; tür: Level }): InteriorPlan => {
  const flamme = (p: V3, power = 0.42): LightPlan => ({ kind: 'kerze', at: p, power, on: l.kerzen }), lampe = (p: V3, power: number, color?: number): LightPlan => ({ kind: 'lampe', at: p, power, on: l.strom, ...(color === undefined ? {} : { color }) });
  return {
    at, q, box: { x0: -W, x1: W, y0: 0, y1: 6.6, z0: CHOR.z - CHOR.r + 0.27, z1: HALLE.z1 },
    lights: [
      // Bemaltes Glas lässt etwa die Hälfte herein, gefärbt.
      ...[-1, 1].map((s): LightPlan => ({ kind: 'fenster', at: [s * (W - 0.02), 3, MITTE], size: [7.5, 3.2], ry: (-s * Math.PI) / 2, power: 0.6, color: s < 0 ? 0xffe6cc : 0xffdcd2 })),
      { kind: 'fenster', at: [0, 2.9, CHOR.z - CHOR.r + 0.3], size: [2.6, 3], power: 0.6, color: 0xffe2b0 },
      { kind: 'fenster', at: [0, 1.4, HALLE.z1 - 0.02], size: [1.3, 2.6], ry: Math.PI, on: l.tür },
      ...BANKKERZEN.map((p) => flamme(p)), flamme([-0.43, 1.4, ALTAR + 0.05], 0.6), flamme([0.43, 1.4, ALTAR + 0.05], 0.6), flamme([KRANZ[0], KRANZ[1] + 0.35, KRANZ[2]], 0.8),
      ...LEUCHTER.map((p) => lampe(p, 0.8)), lampe(STERN, 1.5, 0xffd89a), lampe([0, 3.62, 5.1], 0.6), lampe([BAUM[0] - 0.35, 1.5, BAUM[2] + 0.35], 0.6, 0xffcf8a),
    ],
  };
};

/* ---------------------------------------------------------------- Bau */
/** Boden, Wände, Decke, Fenstergewände. Für sich schon ein Raum. */
export function hülle(g: Geo): void {
  const r = makeRng(520), { z0, z1, w, h } = HALLE;
  // Steinplatten, jede mit eigenem Ton, ausgetreten in der Mitte
  g.box(W * 2, 0.02, SCHIFF.z1 - CHOR.z + CHOR.r, 0, -0.005, (SCHIFF.z1 + CHOR.z - CHOR.r) / 2, 0x6d6152);
  g.box(w * 2, 0.02, z1 - z0, 0, -0.005, (z0 + z1) / 2, 0x6d6152);
  läufer(g);
  g.stuff = 'stein';
  for (let k = 0; k < 22; k++) for (let i = 0; i < 8; i++) {
    const z = z1 - 0.36 - k * 0.7, halle = z > SCHIFF.z1 - 0.2, b = (halle ? w : W) * 2, n = halle ? 4 : 8;
    if (i >= n || z < CHOR.z - 2) continue;
    g.box(b / n - 0.03, 0.025, 0.67, -b / 2 + (b / n) * (i + 0.5), 0.004 + r() * 0.006, z, r.pick([0xb8a78c, 0xad9b80, 0xc2b299, 0xa59378]), { rx: r.range(-0.004, 0.004) });
  }
  // Turmhalle
  g.stuff = 'putz';
  for (const s of [-1, 1]) g.at(-s * w, 0, (z0 + z1) / 2, (s * Math.PI) / 2, () => {
    const l = (z1 - z0) / 2;
    wand(g, [[-l, 0], [l, 0], [l, h], [-l, h]], [], 0, PUTZ);
    täfer(g, l * 2, 1.1);
  });
  g.box(w * 2, 0.1, z1 - z0, 0, h, (z0 + z1) / 2, HOLZ, { stuff: 'bretter' });
  g.at(0, 0, z1, Math.PI, () => wand(g, mitTor([[-w, 0], [w, 0], [w, h], [-w, h]], spitz(TÜR.w, TÜR.h)), [], 0, PUTZ));
  // Schiff
  for (const s of [-1, 1]) g.at(-s * W, 0, MITTE, (s * Math.PI) / 2, () => {
    wand(g, [[-LANG / 2, 0], [LANG / 2, 0], [LANG / 2, H], [-LANG / 2, H]], FENSTER.map((x) => LICHT.breit.map(([a, b]): P2 => [a + x, b])), 0.04, PUTZ);
    täfer(g, LANG, 1.0);
    for (const x of FENSTER) {
      leiste(g, bogen(1.68, 3.72, x, 1.2, 8), 0.13, 0.05, 0, C.werk, { stuff: 'stein' });
      g.box(1.9, 0.07, 0.2, x, 1.14, 0.08, C.werk, { stuff: 'stein' });
    }
    for (const x of PFEILER) {
      g.box(0.46, 0.5, 0.3, x, 0, 0.13, C.werk, { stuff: 'stein' });
      g.cyl(0.15, 0.15, 3.65, x, 0.5, 0.13, C.werk, { stuff: 'quader' }, 16);
      gedreht(g, [[0.19, 0], [0.21, 0.04], [0.19, 0.08], [0.15, 0.1]], x, 0.5, 0.13, C.werk, { stuff: 'stein' }, 10);
      gedreht(g, [[0.15, 0], [0.17, 0.05], [0.16, 0.08], [0.2, 0.2], [0.27, 0.3], [0.27, 0.36], [0, 0.36]], x, 4.05, 0.13, C.werk, { stuff: 'stein' }, 10);
    }
    // Gemaltes Band unter der Decke
    g.box(LANG, 0.2, 0.012, 0, H - 0.42, 0.006, 0x8c3b30);
    for (let k = 0; k < 28; k++) g.box(0.1, 0.1, 0.012, -LANG / 2 + 0.16 + k * 0.31, H - 0.37, 0.009, 0xe2b64c, { rz: Math.PI / 4 });
  });
  for (const s of [-1, 1]) g.box(W * 1.13, 0.08, LANG, s * W * 0.5, H + 0.72, MITTE, 0x9a6a3e, { rz: -s * 0.46, stuff: 'latten' });
  g.stuff = 'holz';
  for (const z of [-3.9, -1.5, 1.5, 3.9]) {
    g.box(W * 2, 0.2, 0.17, 0, H - 0.12, MITTE + z, NUSS);
    for (const s of [-1, 1]) { g.beam([s * W, H + 0.02, MITTE + z], [0, H + 1.4, MITTE + z], 0.08, NUSS); g.beam([s * 1.5, H, MITTE + z], [s * 0.7, H + 1.02, MITTE + z], 0.05, NUSS); }
    g.box(0.12, 1.4, 0.12, 0, H, MITTE + z, NUSS);
  }
  g.stuff = 'putz';
  g.at(0, 0, SCHIFF.z1 - 0.16, Math.PI, () => { wand(g, mitTor([[-W, 0], [W, 0], [W, H], [0, H + 1.4], [-W, H]], TURMBOGEN), [], 0, PUTZ); leiste(g, bogen(2.46, 3.84, 0, 0, 12), 0.16, 0.07, 0, C.werk, { stuff: 'stein' }); });
  g.at(0, 0, SCHIFF.z1 - 0.12, 0, () => wand(g, mitTor([[-w, 0], [w, 0], [w, h], [-w, h]], TURMBOGEN), [], 0, PUTZ));
  // Chorbogen und Chor
  g.at(0, 0, SCHIFF.z0 + 0.16, 0, () => {
    wand(g, mitTor([[-W, 0], [W, 0], [W, H], [0, H + 1.4], [-W, H]], spitz(4.2, 4.7)), [], 0, PUTZ);
    leiste(g, bogen(4.32, 4.78, 0, 0, 16), 0.21, 0.1, 0, C.werk, { stuff: 'quader' });
    leiste(g, bogen(4.72, 5.06, 0, 0, 16), 0.07, 0.03, 0, 0x8c3b30);
  });
  // Er endet am Chorbogen: `V` ist sein Stück davor, von seiner Mitte aus. Der Rest des Achtecks stünde im Schiff.
  const R = CHOR.r - 0.27, b = R * Math.tan(Math.PI / 8) + 0.02, V = SCHIFF.z0 + 0.15 - CHOR.z;
  for (const k of [0.5, 0.75, 1, 1.25, 1.5]) g.at(Math.sin(k * Math.PI) * R, 0, CHOR.z + Math.cos(k * Math.PI) * R, k * Math.PI + Math.PI, () => {
    const offen = k > 0.6 && k < 1.4, x0 = k > 1.4 ? -V : -b, x1 = k < 0.6 ? V : b;
    wand(g, [[x0, 0], [x1, 0], [x1, 4.9], [x0, 4.9]], offen ? [LICHT.schmal] : [], 0.03, 0xdcc9a4);
    g.at((x0 + x1) / 2, 0, 0, 0, () => täfer(g, x1 - x0, 1.0));
    if (offen) leiste(g, bogen(1.26, 3.3, 0, 1.25, 12), 0.11, 0.05, 0, C.werk, { stuff: 'stein' });
    if (k > 0.6) g.cyl(0.07, 0.07, 4.0, b, 0.9, 0.02, C.werk, { stuff: 'stein' }, 14);
  });
  // Sternenhimmel über dem Chor
  g.at(0, 4.89, CHOR.z, -Math.PI / 2, () => put(g, zuschnitt(new THREE.CylinderGeometry(R + 0.15, R + 0.15, 0.08, 8).rotateY(Math.PI / 8), [-R - 0.2, V]), 0, 0, 0, 0x2f3f73, { stuff: 'putz' }));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 26) * (R - 0.15); if (Math.sin(a) * q < V - 0.06) g.at(Math.cos(a) * q, 4.84, CHOR.z + Math.sin(a) * q, a, () => g.at(0, 0, 0, 0, () => { for (const s of [0, 1]) g.box(0.075, 0.008, 0.075, 0, 0, 0, C.gold, { ry: s * Math.PI / 4, stuff: 'lack' }); })); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + Math.PI / 8, l = Math.min(1, V / Math.max(0.01, Math.sin(a) * R)); g.beam([Math.cos(a) * R * l, 4.82 - 0.27 * l, CHOR.z + Math.sin(a) * R * l], [0, 4.82, CHOR.z], 0.05, C.werk, { stuff: 'stein' }); }
  // Chorstufe
  g.stuff = 'stein';
  g.box(3.9, 0.12, 2.9, 0, 0.02, CHOR.z - 0.35, C.werk);
  g.cyl(0.06, 0.06, 3.9, 0, -1.87, CHOR.z + 1.1, C.werk, { rz: Math.PI / 2 }, 14);
  g.stuff = 'lack';
}
/** Holzverkleidung einer Wand nach +z: Bretter, Fußleiste, Abschluss, unten von Schuhen gedunkelt */
function täfer(g: Geo, l: number, h: number): void {
  g.box(l, h, 0.035, 0, 0, 0.018, TÄFER, { stuff: 'latten' });
  g.box(l + 0.01, 0.135, 0.055, 0, 0, 0.0325, 0x47604f, { stuff: 'holz' });
  g.box(l + 0.01, 0.05, 0.085, 0, h - 0.02, 0.0475, 0x6d8f7a, { stuff: 'holz' });
}

/* -------------------------------------------------------- Einrichtung */
/** Chor mit Altar, Orgel, Kanzel und Baum */
export function einrichtung(g: Geo): void {
  altar(g);
  orgel(g);
  kanzel(g);
  papierstern(g);
  baum(g, BAUM[0], BAUM[1], BAUM[2], 3.25, { seed: 9 });
  platte(g, stern(0.2, 0, 3.36, 5), 0.05, BAUM[0], 0, BAUM[2] - 0.02, C.gold, { glow: 1.2 }, true);
  // Unterm Baum: Tuch, Päckchen, ein Holzschaf
  g.cyl(0.62, 0.68, 0.025, BAUM[0], 0.02, BAUM[2], 0x8c2f2b, { stuff: 'stoff' }, 9);
  for (const [x, z, a, c, d] of [[-0.5, 0.42, 0.3, 0x3f78b8, 0xf1e8d8], [-0.2, 0.62, -0.2, 0xc8963a, 0xb3221c], [0.35, 0.55, 0.7, 0x3f7a55, 0xe2b64c]] as const) g.at(BAUM[0] + x, 0.045, BAUM[2] + z, a, () => { polster(g, 0.27, 0.17, 0.21, 0, 0, 0, c, { stuff: 'lack' }); g.box(0.28, 0.176, 0.035, 0, 0, 0, d); g.box(0.035, 0.177, 0.218, 0, 0, 0, d); schleife(g, 0.13, 0, 0.2, 0, d); });
  // Liedertafel links vom Chorbogen: 24, 7 und eine Nummer, die auf dem Kopf hängt
  g.at(-2.68, 2.35, SCHIFF.z0 + 0.19, 0, () => {
    g.box(0.56, 0.82, 0.04, 0, 0, 0, NUSS, { stuff: 'holz' });
    [[2, 4], [7], [1, 9, 6]].forEach((n, i) => n.forEach((c, k) => { const x = (k - (n.length - 1) / 2) * 0.15; g.box(0.12, 0.17, 0.015, x, 0.57 - i * 0.24, 0.045, 0xf1e8d8, { rz: i === 2 && k === 2 ? 0.12 : 0 }); ziffer(g, c, x, 0.59 - i * 0.24, 0.056); }));
  });
}
/** Kränze, Leuchter, Grün und der Gast in der letzten Reihe */
export function schmuck(g: Geo): void {
  const r = makeRng(79);
  gast(g);
  // Adventskranz an roten Bändern
  g.at(...KRANZ, 0, () => {
    kranz(g, 0.62, 0, 0, 0, { seed: 5, liegend: true, dicke: 0.2 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.6, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; g.beam([x, 0.04, z], [0, 1.5, 0], 0.014, 0xa8231d); gedreht(g, [[0, 0], [0.07, 0], [0.085, 0.03], [0.07, 0.03]], x, 0.09, z, C.gold, {}, 9); kerze(g, x, 0.11, z, 0.24 - k * 0.035, { r: 0.045, color: 0xa8231d }); }
    schleife(g, 0.34, 0, 1.45, 0, 0xa8231d);
  });
  // Wandleuchter an den Pfeilern
  for (const [x, y, z] of LEUCHTER) {
    const s = Math.sign(x);
    g.cyl(0.075, 0.075, 0.03, x + s * 0.09, y - 0.13, z, C.gold, { rz: Math.PI / 2 }, 9);
    g.beam([x + s * 0.09, y - 0.12, z], [x - s * 0.02, y - 0.17, z], 0.013, C.gold);
    gedreht(g, [[0, 0], [0.05, 0.01], [0.07, 0.035], [0.02, 0.05]], x - s * 0.02, y - 0.18, z, C.gold, {}, 9);
    gedreht(g, [[0.035, 0], [0.075, 0.05], [0.09, 0.12], [0.078, 0.19], [0.05, 0.225]], x - s * 0.02, y - 0.13, z, 0xffe3b0, { glow: 2.1 }, 9);
  }
  // Tannengrün auf den Fensterbänken, je ein vergessenes Ding dazu
  for (const s of [-1, 1]) for (const z of FENSTER) {
    const x = s * (W - 0.09), m = MITTE + z;
    for (let k = 0; k < 8; k++) zweig(g, [x, 1.24, m - 0.7 + k * 0.18], [r.range(-0.4, 0.4), 0.12, r.range(-1, 1)], 0.27, r);
    for (const k of [-0.45, 0.4]) g.ball(0.05, x - s * 0.02, 1.27, m + k, r.pick([0xb3221c, C.gold]), {}, 6);
    gedreht(g, [[0, 0], [0.04, 0.01], [0.055, 0.05], [0.04, 0.1], [0.012, 0.13], [0, 0.13]], x, 1.22, m + 0.05, 0x7a5233, {}, 6);
  }
  for (const s of [-1, 1]) { kranz(g, 0.21, s * 1.68, 2.3, HALLE.z0 - 0.09, { seed: 12 + s, dicke: 0.1 }); }
  girlande(g, bogen(2.5, 3.86, 0, 0, 10).filter(([, y]) => y > 1.5).map(([x, y]): V3 => [x, y, HALLE.z0 + 0.16]), 0.15, { seed: 21, kugel: 0.42 });
}
/** Bänke und Turmhalle */
export function gestühl(g: Geo): void {
  const r = makeRng(78);
  for (let i = 0; i < REIHEN; i++) for (const s of [-1, 1]) g.at(s * 1.85, 0.03, reihe(i), 0, () => bank(g, i, s, r));
  vorhalle(g);
}
/** Ziffer aus sieben Strichen, 0,07 breit und 0,12 hoch */
function ziffer(g: Geo, n: number, x: number, y: number, z: number): void {
  const an = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'][n]!;
  [[0, 0.12, 1], [-0.03, 0.09, 0], [0.03, 0.09, 0], [0, 0.06, 1], [-0.03, 0.03, 0], [0.03, 0.03, 0], [0, 0, 1]].forEach(([a, b, q], i) => { if (an[i] === '1') g.box(q ? 0.06 : 0.014, q ? 0.014 : 0.06, 0.006, x + a!, y + b! - (q ? 0.007 : 0.03), z, 0x2a2018); });
}
function läufer(g: Geo): void {
  const z0 = CHOR.z + 1.2, z1 = 6.5, l = z1 - z0, m = (z0 + z1) / 2, r = makeRng(3);
  g.box(1.04, 0.022, l, 0, 0.028, m, 0x7e2220, { stuff: 'stoff' });
  for (const s of [-1, 1]) { g.box(0.045, 0.024, l - 0.01, s * 0.42, 0.028, m, 0xc99a3c, { stuff: 'stoff' }); g.box(0.012, 0.024, l - 0.01, s * 0.37, 0.028, m, 0xc99a3c); }
  for (let k = 0; k < 17; k++) g.box(0.15, 0.024, 0.15, 0, 0.0285, z0 + 0.5 + k * ((l - 1) / 16), 0xa83a30, { ry: Math.PI / 4, stuff: 'stoff' });
  for (let k = 0; k < 26; k += 2) for (const [z, s] of [[z0, -1], [z1, 1]] as const) g.box(0.014, 0.008, 0.07 + r() * 0.03, -0.5 + k * 0.04, 0.0295, z + s * 0.04, 0xd8bd84, { ry: r.range(-0.3, 0.3) });
  // Eine Welle, über die jeder einmal stolpert
  g.cyl(0.035, 0.035, 1.03, 0.0, -0.475, 3.05, 0x7e2220, { rz: Math.PI / 2, ry: 0.06, stuff: 'stoff', sx: 0.9 }, 9);
  // Nasse Tritte von der Tür herein, sie werden kleiner
  for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, q = 1 - k * 0.12; g.ball(0.07 * q, s * 0.13 + r.range(-0.03, 0.03), 0.051, 6.2 - k * 0.42, 0x4e1614, { sy: 0.02, sz: 1.7 }, 6); }
  // Ein Liedblatt ist heruntergefallen
  g.box(0.2, 0.004, 0.28, -0.32, 0.055, 0.7, 0xf4ecd8, { ry: 0.5, rx: 0.02 });
  for (let k = 0; k < 5; k++) g.at(-0.32, 0.06, 0.7, 0.5, () => g.box(0.14, 0.002, 0.008, 0, 0, -0.09 + k * 0.045, 0x5a4a3c));
}
function altar(g: Geo): void {
  g.at(0, 0.14, ALTAR, 0, () => {
    g.box(1.6, 0.1, 0.72, 0, 0, 0, C.stein, { stuff: 'stein' });
    g.box(1.42, 0.62, 0.56, 0, 0.1, 0, 0xd9cbb0, { stuff: 'stein' });
    for (const x of [-0.62, 0.62]) { g.cyl(0.055, 0.055, 0.56, x, 0.13, 0.29, C.werk, { stuff: 'stein' }, 9); g.box(0.15, 0.05, 0.15, x, 0.66, 0.28, C.werk); }
    g.box(1.66, 0.08, 0.76, 0, 0.72, 0, C.werk, { stuff: 'stein' });
    // Tuch mit Bogenkante und Stickerei
    g.box(1.7, 0.018, 0.8, 0, 0.8, 0, 0xf6efe0, { stuff: 'stoff' });
    g.box(1.7, 0.13, 0.016, 0, 0.68, 0.4, 0xf6efe0, { stuff: 'stoff' });
    for (let k = 0; k < 17; k++) g.cyl(0.05, 0.05, 0.024, -0.8 + k * 0.1, 0.668, 0.4, 0xf6efe0, { rx: Math.PI / 2 }, 9);
    for (let k = 0; k < 17; k++) g.cyl(0.014, 0.014, 0.022, -0.8 + k * 0.1, 0.667, 0.405, 0xb3221c, { rx: Math.PI / 2 }, 6);
    g.box(0.52, 0.5, 0.014, 0, 0.2, 0.3, 0x2f5f96, { stuff: 'stoff' });
    platte(g, stern(0.17, 0, 0.45, 8), 0.02, 0, 0, 0.312, C.gold);
    for (let k = 0; k < 13; k++) g.box(0.012, 0.07, 0.01, -0.24 + k * 0.04, 0.14, 0.306, C.gold);
    for (const x of [-0.62, -0.38, 0.38, 0.62]) {
      gedreht(g, [[0, 0], [0.075, 0], [0.07, 0.02], [0.022, 0.05], [0.032, 0.09], [0.018, 0.13], [0.02, 0.19], [0.06, 0.21], [0.062, 0.225], [0, 0.225]], x, 0.818, 0, C.gold, {}, 9);
      kerze(g, x, 1.04, 0, 0.2 + Math.abs(x) * 0.28, { r: 0.036 });
    }
    // Großes Buch auf schrägem Pult, Lesezeichen heraus
    g.at(0, 0.82, 0.05, 0, () => { g.box(0.34, 0.03, 0.24, 0, 0.05, 0, NUSS, { rx: 0.45, stuff: 'holz' }); for (const s of [-1, 1]) g.box(0.16, 0.03, 0.22, s * 0.08, 0.075, 0, 0xf4ecd8, { rx: 0.45, rz: s * -0.1 }); g.box(0.02, 0.14, 0.006, 0.03, -0.04, 0.13, 0xb3221c, { rx: 0.1 }); });
  });
  girlande(g, [[-0.78, 0.8, ALTAR + 0.42], [-0.4, 0.66, ALTAR + 0.45], [0, 0.61, ALTAR + 0.46], [0.4, 0.66, ALTAR + 0.45], [0.78, 0.8, ALTAR + 0.42]], 0.075, { seed: 33, kugel: 0.32 });
}
/** Kleine Orgel im Chor. Die dritte Pfeife von rechts ist eine Ofenröhre. */
function orgel(g: Geo): void {
  g.at(-1.42, 0.02, CHOR.z - 0.25, Math.PI / 2 - 0.35, () => {
    g.box(1.15, 1.0, 0.5, 0, 0, -0.12, NUSS, { stuff: 'holz' });
    g.box(1.25, 0.06, 0.6, 0, 1.0, -0.1, 0x7a4c2c, { stuff: 'holz' });
    for (const s of [-1, 1]) g.box(0.09, 1.25, 0.42, s * 0.55, 1.06, -0.14, NUSS, { stuff: 'holz' });
    for (let k = 0; k < 9; k++) {
      const q = Math.abs(k - 4), h = 1.35 - q * 0.13, x = -0.42 + k * 0.105, rohr = k === 6;
      g.cyl(0.044, 0.044, h, x, 1.12, 0, rohr ? 0x55595e : 0xc9c3b2, { stuff: rohr ? 'metall' : 'lack' }, 9);
      g.cone(0.044, -0.07, x, 1.12, 0, 0xb5ae9c, {}, 9);
      g.box(0.04, 0.03, 0.02, x, 1.24, 0.038, 0x2a2521);
      if (rohr) g.cyl(0.05, 0.05, 0.05, x, 1.8, 0, 0x6d7176, {}, 9);
    }
    g.box(0.9, 0.05, 0.26, 0, 0.72, 0.22, NUSS, { stuff: 'holz' });
    g.box(0.8, 0.022, 0.12, 0, 0.77, 0.26, 0xf4ecd8);
    for (let k = 0; k < 21; k++) if (k % 7 !== 2 && k % 7 !== 6) g.box(0.018, 0.018, 0.075, -0.375 + k * 0.038, 0.79, 0.24, 0x1d1714);
    g.box(0.42, 0.24, 0.012, 0.02, 0.86, 0.17, 0xf4ecd8, { rx: -0.2 });
    g.box(0.7, 0.05, 0.26, 0, 0.42, 0.72, C.holzHell, { stuff: 'holz' });
    polster(g, 0.42, 0.06, 0.24, 0.05, 0.47, 0.72, 0x8c2f2b, { ry: 0.1 });
    for (const s of [-1, 1]) g.box(0.05, 0.42, 0.22, s * 0.28, 0, 0.72, NUSS, { stuff: 'holz' });
  });
}
function kanzel(g: Geo): void {
  g.at(-2.3, 0, -4.3, 0.5, () => {
    g.stuff = 'holz';
    gedreht(g, [[0.3, 0], [0.3, 0.08], [0.17, 0.14], [0.13, 0.3], [0.17, 0.5], [0.13, 0.72], [0.2, 0.86], [0.42, 1.02], [0.5, 1.06]], 0, 0, 0, NUSS, {}, 9);
    g.cyl(0.52, 0.48, 0.8, 0, 1.05, 0, C.holzHell, {}, 8);
    for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU, q = 0.465; g.at(Math.sin(a) * q, 0, Math.cos(a) * q, a, () => { g.box(0.27, 0.54, 0.02, 0, 1.17, 0.012, 0x8f5f34, { rx: -0.05 }); platte(g, stern(0.075, 0, 1.44, 5), 0.02, 0, 0, 0.028, C.gold, { stuff: 'lack' }); }); }
    for (const [y, q] of [[1.045, 0.53], [1.84, 0.58]] as const) g.cyl(q, q, 0.07, 0, y, 0, NUSS, {}, 8);
    g.stuff = 'lack';
    g.box(0.46, 0.03, 0.32, 0, 1.98, 0.32, NUSS, { rx: 0.4, stuff: 'holz' });
    g.box(0.4, 0.3, 0.014, 0, 1.6, 0.545, 0x2f5f96, { stuff: 'stoff' });
    // Die Predigt, siebte Fassung; zwei Blätter sind schon unterwegs nach unten
    for (let k = 0; k < 4; k++) g.box(0.2, 0.004, 0.27, -0.04 + k * 0.02, 2.005 + k * 0.006, 0.32, 0xf4ecd8, { rx: 0.4, ry: k * 0.09 - 0.1 });
    for (const [x, z, a] of [[0.5, 0.62, 0.8], [0.72, 0.4, -0.4]] as const) g.box(0.2, 0.004, 0.27, x, 0.045, z, 0xf4ecd8, { ry: a });
  });
}
/** Gefalteter Stern mit 26 Zacken: Jede fängt ihr eigenes Licht, statt als weißer Fleck zu verschwimmen. */
function papierstern(g: Geo): void {
  const [x, y, z] = STERN;
  g.beam([x, y + 0.5, z], [x, 5.9, z], 0.01, C.eisen);
  g.ball(0.17, x, y, z, 0xffc772, { glow: 1.5 }, 9);
  for (let i = 0; i < 26; i++) {
    const v = 1 - (2 * (i + 0.5)) / 26, q = Math.sqrt(1 - v * v), a = i * 2.399963, d: V3 = [Math.cos(a) * q, v, Math.sin(a) * q], l = i % 2 ? 0.42 : 0.3;
    g.cyl(0, 0.085, l, x + d[0] * (0.13 + l / 2), y + d[1] * (0.13 + l / 2) - l / 2, z + d[2] * (0.13 + l / 2), i % 2 ? 0xffd287 : 0xff9d52, { ry: Math.atan2(d[0], d[2]), rx: Math.acos(v), glow: i % 2 ? 1.05 : 0.8 }, 4);
  }
}
/** Bank i auf Seite s: geschnitzte Wangen, Buchbrett, und was so liegen bleibt */
function bank(g: Geo, i: number, s: number, r: ReturnType<typeof makeRng>): void {
  g.stuff = 'holz';
  const ton = i % 3 === 1 ? 0x8f5c32 : i % 3 ? 0x99663a : 0x86552e;
  g.box(2.24, 0.045, 0.38, 0, 0.375, -0.01, ton);
  g.cyl(0.0225, 0.0225, 2.24, 0, 0.3975 - 1.12, -0.2, ton, { rz: Math.PI / 2 }, 6);
  for (const [y, h] of [[0.46, 0.13], [0.61, 0.13], [0.76, 0.09]] as const) g.box(2.24, h - 0.012, 0.03, 0, y, 0.2 + (y - 0.4) * 0.08, ton, { rx: 0.08 });
  g.cyl(0.032, 0.032, 2.26, 0, 0.87 - 1.13, 0.235, NUSS, { rz: Math.PI / 2 }, 9);
  g.box(2.2, 0.022, 0.15, 0, 0.66, 0.3, NUSS);
  g.box(2.2, 0.05, 0.02, 0, 0.67, 0.375, NUSS);
  g.box(2.2, 0.05, 0.08, 0, 0.1, 0.32, NUSS);
  // Wange: unten breit, oben eine Schnecke
  const p: P2[] = [[-0.27, 0], [0.27, 0], [0.27, 0.06], [0.23, 0.12], [0.24, 0.5], [0.29, 0.82], [0.27, 0.92], [0.2, 0.96], [0.12, 0.93], [0.1, 0.84], [0.12, 0.7], [0.06, 0.58], [-0.1, 0.53], [-0.24, 0.5], [-0.27, 0.44], [-0.22, 0.3], [-0.22, 0.12], [-0.27, 0.06]];
  for (const e of [-1, 1]) g.at(e * 1.14 - 0.035, 0, 0.02, -Math.PI / 2, () => platte(g, p, 0.07, 0, 0, -0.07, NUSS, {}, true));
  g.stuff = 'lack';
  g.at(-s * 1.14, 0.88, 0.21, -s * Math.PI / 2, () => g.cyl(0.05, 0.05, 0.09, 0, -0.045, 0, C.holzHell, { rx: Math.PI / 2, stuff: 'holz' }, 9));
  if (i % 2 === 0) {
    const x = -s * 1.15;
    g.cyl(0.014, 0.014, 0.62, x, 0.9, 0.02, C.eisen, {}, 6);
    for (const y of [1.02, 1.3]) g.ball(0.026, x, y, 0.02, C.eisen, {}, 5);
    gedreht(g, [[0, 0], [0.035, 0.01], [0.075, 0.03], [0.08, 0.045], [0.06, 0.04], [0, 0.03]], x, 1.44, 0.02, C.eisen, {}, 9);
    kerze(g, x, 1.47, 0.02, 0.15 + (i % 4) * 0.02);
    schleife(g, 0.16, x - s * 0.0, 0.86, 0.3, 0xa8231d);
  } else for (let k = 0; k < 5; k++) zweig(g, [-s * 1.2, 0.86 - k * 0.04, 0.05], [-s * 0.3, -0.8 + k * 0.1, (k - 2) * 0.35], 0.24, r);
  // Gesangbücher: im Brett gelehnt, eines liegt auf der Bank
  for (let k = 0; k < 5; k++) if (r() < 0.75) g.box(0.13, 0.18, 0.028, -0.9 + k * 0.44 + r.range(-0.06, 0.06), 0.68, 0.32, r.pick([0x2a2f45, 0x5a2320, 0x28402f]), { rx: -0.16, rz: r.range(-0.08, 0.08) });
  if (i !== 2) buch(g, r.range(-0.8, 0.8), 0.4, -0.04, r.pick([0x2a2f45, 0x5a2320]), r.range(-0.6, 0.6));
  if (i % 2) for (const x of [-0.55, 0.5]) polster(g, 0.4, 0.06, 0.34, x + r.range(-0.1, 0.1), 0.4, -0.02, r.pick([0x8c2f2b, 0x3f6a4d, 0x35506b]), { ry: r.range(-0.12, 0.12) });
  // Ein Handschuh. Der andere ist im Fundbüro.
  if (i === 1 && s < 0) { g.ball(0.055, 0.98, 0.43, -0.05, 0x3f78b8, { sy: 0.45, sz: 1.5, stuff: 'stoff' }, 9); g.ball(0.022, 1.04, 0.43, -0.07, 0x3f78b8, { sy: 0.6, sz: 1.6, ry: 0.6 }, 8); }
}
/** Turmhalle: Haken mit Mänteln, Schirme, Glockenseile, an denen man besser nicht zieht */
function vorhalle(g: Geo): void {
  const { w } = HALLE;
  g.at(-w + 0.03, 0, 4.95, Math.PI / 2, () => {
    g.box(1.5, 0.1, 0.035, 0, 1.62, 0.02, NUSS, { stuff: 'holz' });
    [0x35506b, 0, 0x7a5a8c, 0x8c3830].forEach((c, k) => {
      const x = -0.54 + k * 0.36;
      g.ball(0.022, x, 1.66, 0.09, C.gold, {}, 10);
      g.beam([x, 1.66, 0.03], [x, 1.66, 0.09], 0.01, C.gold);
      if (!c) return;
      gedreht(g, [[0.02, 0.8], [0.08, 0.77], [0.12, 0.6], [0.12, 0.3], [0.16, 0], [0.13, 0.01], [0, 0.02]], x, 0.84, 0.1, c, { sz: 0.55, stuff: 'stoff' }, 9);
      for (const s of [-1, 1]) g.cyl(0.035, 0.045, 0.5, x + s * 0.12, 1.0, 0.11, c, { rz: s * 0.1, stuff: 'stoff' }, 9);
    });
    gedreht(g, [[0.12, 0], [0.13, 0.4], [0.145, 0.42], [0.12, 0.42], [0.11, 0.03], [0, 0.03]], 0.75, 0.03, 0.18, 0x7a5a34, {}, 9);
    for (const [x, a, c] of [[0.71, 0.14, 0x2f5d4a], [0.79, -0.1, 0x8c2f2b]] as const) { g.cone(0.05, -0.5, x, 0.75, 0.18, c, { rz: a, stuff: 'stoff' }, 10); g.torus(0.03, 0.008, x - a * 0.36, 0.82, 0.18, NUSS); }
  });
  // Hängelampe aus Milchglas
  g.beam([0, 3.75, 5.1], [0, HALLE.h, 5.1], 0.012, C.eisen);
  gedreht(g, [[0, 0], [0.09, 0.02], [0.15, 0.1], [0.14, 0.2], [0.05, 0.26]], 0, 3.5, 5.1, 0xffe3b0, { glow: 1.9 }, 9);
  gedreht(g, [[0.155, 0.09], [0.165, 0.11], [0.155, 0.13]], 0, 3.5, 5.1, C.gold, {}, 9);
  for (const [x, z, y] of [[0.98, 4.4, 1.0], [1.0, 5.3, 1.35]] as const) {
    g.cyl(0.016, 0.016, HALLE.h - y, x, y, z, 0xcbb588, { stuff: 'stoff' }, 6);
    g.cyl(0.035, 0.035, 0.42, x, y + 0.05, z, 0xb3221c, { stuff: 'stoff' }, 9);
    g.ball(0.05, x, y, z, 0xcbb588, {}, 9);
  }
  // Tischchen mit Liedblättern und einer Dose für die Heizung. Sie ist seit Jahren halb voll.
  g.at(w - 0.24, 0, 5.95, -Math.PI / 2, () => {
    g.box(0.62, 0.04, 0.36, 0, 0.72, 0, C.holzHell, { stuff: 'holz' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(0.018, 0.026, 0.72, a * 0.26, 0, b * 0.13, NUSS, {}, 6);
    for (let k = 0; k < 6; k++) g.box(0.19, 0.006, 0.26, -0.14, 0.76 + k * 0.007, 0, 0xf4ecd8, { ry: Math.sin(k * 3) * 0.12 });
    g.cyl(0.055, 0.055, 0.14, 0.17, 0.76, 0.03, 0x3f7a55, { stuff: 'metall' }, 9);
    g.box(0.05, 0.004, 0.012, 0.17, 0.901, 0.03, 0x1d1714);
  });
}
/** Letzte Reihe, außen am Gang, wo es zieht: ein Schneemann mit Gesangbuch. */
function gast(g: Geo): void {
  const SCHNEE = 0xf0f4fb;
  g.at(0.98, 0.42, reihe(0) - 0.01, Math.PI, () => {
    g.ball(0.27, 0, 0.21, 0, SCHNEE, { sy: 0.85, stuff: 'schnee' }, 9);
    g.ball(0.2, 0, 0.56, 0, SCHNEE, { stuff: 'schnee' }, 9);
    g.ball(0.15, 0, 0.84, 0, SCHNEE, { stuff: 'schnee' }, 9);
    g.torus(0.13, 0.042, 0, 0.7, 0, 0xa8231d, { rx: Math.PI / 2, stuff: 'stoff' });
    g.box(0.09, 0.28, 0.035, 0.1, 0.44, -0.17, 0xa8231d, { rx: -0.16, stuff: 'stoff' });
    for (let k = 0; k < 4; k++) g.box(0.012, 0.05, 0.012, 0.07 + k * 0.02, 0.4, -0.2, 0xa8231d);
    for (const s of [-1, 1]) g.ball(0.018, s * 0.05, 0.88, 0.138, 0x1d1714, {}, 10);
    // Den Hut hat er abgenommen, das gehört sich so.
    gedreht(g, [[0, 0], [0.19, 0], [0.2, 0.012], [0.12, 0.022], [0.115, 0.15], [0.1, 0.165], [0, 0.165]], -0.4, 0, 0.02, 0x2a2521, { stuff: 'stoff' }, 9);
    g.cyl(0.122, 0.122, 0.03, -0.4, 0.025, 0.02, 0xa8231d, {}, 9);
    g.cone(0.024, 0.18, 0, 0.75, 0.22, 0xe0762a, { rx: Math.PI / 2 }, 10);
    g.box(0.3, 0.012, 0.2, 0, 0.53, 0.23, 0xf4ecd8, { rx: 0.5 });
    for (const s of [-1, 1]) { g.beam([s * 0.18, 0.6, 0.05], [s * 0.15, 0.5, 0.26], 0.012, 0x5a3c26); g.beam([s * 0.15, 0.5, 0.26], [s * 0.1, 0.53, 0.3], 0.008, 0x5a3c26); }
  });
  gedreht(g, [[0.34, 0], [0.31, 0.007], [0, 0.009]], 0.74, 0.034, reihe(0) - 0.25, 0x7f9fb4, { sz: 0.8 }, 9);
}
/** Eine sitzende Gestalt von hinten: Mantel, Schal, Mütze. Alle gleich viele Dreiecke, damit man abzählen kann. */
export function gemeinde(g: Geo): void {
  const mantel = [0x8c3830, 0x2f5d4a, 0x35506b, 0x7a5a8c, 0xb0702c, 0x4b5361], mütze = [0xc8302a, 0xe2b64c, 0x3f78b8, 0x3f9a62, 0xf0e2c4];
  PLÄTZE.forEach(([x, z], i) => g.at(x, 0.42, z, ((i * 5) % 7) * 0.06 - 0.18, () => {
    g.cyl(0.13, 0.21, 0.52, 0, 0, 0, mantel[(i * 5) % 6]!, { stuff: 'stoff' }, 9);
    g.cyl(0.12, 0.13, 0.07, 0, 0.5, 0, mütze[(i * 3 + 1) % 5]!, { stuff: 'stoff' }, 9);
    g.ball(0.15, 0, 0.68, 0, 0xe8b48c, {}, 9);
    g.ball(0.165, 0, 0.73, 0.02, mütze[(i * 3) % 5]!, { sy: 0.85, stuff: 'stoff' }, 9);
    g.ball(0.05, 0, 0.9, 0.02, 0xf6efe0, { stuff: 'stoff' }, 6);
  }));
}
