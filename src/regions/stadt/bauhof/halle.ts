import * as THREE from 'three';
import type { Geo } from '../../../view/geo.ts';
import type { Stuff } from '../../../view/surface.ts';
import type { InteriorPlan } from '../../contract.ts';
import { girlande, kerze, kranz, polster } from '../../einrichtung.ts';
import type { Model } from '../../model.ts';
import { C, WARE, beacon, bricks, chain, crate, dot, dry, fir, gable, lit, mark, ring, saddle, scatter, shade, still, times, tyre, type Draw } from './kit.ts';

/** Halle mit zwei Toren und angebautem Pausenraum. Ursprung auf dem Boden in der Mitte, Schauseite +z. */
const Z = 2.15, W0 = -5.6, WM = -1.6, W1 = 5.6;
const MID = 2, HALF = 3.6, EAVE = 3.2, RIDGE = 4.85, HEAD = 2.72;
/** Hallenboden. Die Grube reicht von hier bis auf den Hof hinunter. */
const FLOOR = 0.3;
const PIT = { x: 0.25, w: 0.42, z0: -1.35, z1: 1.55 } as const;
const GATES = [[-1.3, 1.82], [2.18, 5.3]] as const;
const LOW = 2.5, PEAK = 3.75;
/** Tür und Fenster des Pausenraums; vor der Tür erscheinen die Verlader. */
const DOOR = [-4.95, -4.05] as const, PANE = [-3.75, -1.95] as const, SOLE = 0.08;

/** Torflügel, zweimal gefaltet und aufgeklappt; `s` ist die Seite des Pfeilers, an dem er hängt. */
function leaf(g: Geo, x: number, s: 1 | -1): void {
  g.at(x, 0, Z, s * 0.12, () => {
    for (const [o, r] of [[0, 0], [0.07, 0.1]] as const) {
      g.box(0.05, HEAD - (r ? 0.125 : 0.12), 0.74, -s * o, 0.1, 0.42, r ? C.torDunkel : C.tor, { snow: 0, ry: s * r });
    }
    for (const y of [0.2, 1.1, HEAD - 0.3]) g.box(0.03, 0.1, 0.7, s * 0.035, y, 0.42, C.creme, { snow: 0 });
    // Beidseitig: von innen sieht man die Streben
    for (const y of [0.2, 1.1, HEAD - 0.3]) g.box(0.03, 0.1, 0.7, -s * 0.105, y, 0.42, C.creme, { snow: 0, ry: s * 0.1 });
    g.box(0.07, 0.035, 0.78, -s * 0.02, HEAD - 0.01, 0.42, C.dunkel, { snow: 0.5 });
  });
}
/**
 * Rückseite zum Gleis hin, gezeichnet wie eine Schauseite nach +z. Der Zug fährt nah vorbei, deshalb grüßt hier die ganze Wand:
 * ein Schneemann aus Farbe, dem die Karotte wirklich aus der Mauer steht, daneben Fenster und was sonst keinen Platz fand.
 */
const rueckseite: Draw = dry((g) => {
  const x0 = -W1, x1 = -WM, paus = -W0, o = { snow: 0 };
  bricks(g, x0, x1, 0.5, EAVE, 0, 30, 700);
  g.box(HALF * 2 + 0.01, 0.34, 0.06, -MID, 0, 0.02, C.sockel, { snow: 0.3 });
  // Bild auf der Hallenwand
  g.box(3.5, 3, 0.04, -MID, 0.9, 0.02, 0x2f5f8f, o);
  for (const y of [0.86, 3.86]) g.box(3.66, 0.08, 0.07, -MID, y, 0.03, C.creme, o);
  for (const s of [-1, 1]) g.box(0.08, 3, 0.07, -MID + s * 1.79, 0.9, 0.03, C.creme, o);
  times(16, (i) => dot(g, 0.045 + scatter(i) * 0.05, -MID + (scatter(i + 40) - 0.5) * 3.2, 1.2 + scatter(i + 80) * 2.5, 0.043, C.weiss, o));
  for (const [r, y] of [[0.72, 1.55], [0.52, 2.5]] as const) dot(g, r, -MID - 0.35, y, 0.05, C.weiss, o);
  for (const s of [-1, 1]) dot(g, 0.06, -MID - 0.35 + s * 0.18, 2.65, 0.06, C.dunkel, o);
  times(5, (i) => dot(g, 0.04, -MID - 0.35 + (i - 2) * 0.12, 2.3 + (i - 2) ** 2 * 0.022, 0.06, C.dunkel, o));
  times(3, (i) => dot(g, 0.06, -MID - 0.35, 1.95 - i * 0.28, 0.06, WARE.band, o));
  g.cone(0.09, 0.5, -MID - 0.35, 2.23, 0.3, C.warn, { rx: Math.PI / 2, snow: 0 }, 8);
  g.box(0.9, 0.09, 0.05, -MID - 0.35, 2.92, 0.05, C.dunkel, o);
  g.box(0.56, 0.42, 0.05, -MID - 0.35, 3, 0.05, C.dunkel, o);
  // Ein Arm winkt, der andere hält einen echten Besen
  g.beam([-MID + 0.2, 1.9, 0.06], [-MID + 1.2, 2.75, 0.06], 0.05, C.holzDunkel);
  for (const [a, b] of [[1.5, 2.8], [1.42, 3.02], [1.18, 3.05]] as const) g.beam([-MID + 1.2, 2.75, 0.06], [-MID + a, b, 0.06], 0.035, C.holzDunkel);
  g.beam([-MID - 1.35, 0.95, 0.16], [-MID - 1.2, 3, 0.1], 0.04, C.holz);
  g.box(0.5, 0.34, 0.12, -MID - 1.36, 0.8, 0.14, C.senf, o);
  // Fenster des Pausenraums, Bank und die Reifen vom vorletzten Winter
  const fm = (paus + x1) / 2;
  g.box(1.5, 1.05, 0.05, fm, 1.1, 0.02, C.creme, o);
  for (const s of [-1, 1]) g.box(0.62, 0.85, 0.05, fm + s * 0.34, 1.2, 0.035, 0xffd694, lit(1.1));
  g.box(1.7, 0.07, 0.2, fm, 1.04, 0.09, C.stein, { snow: 0.6 });
  g.box(1.6, 0.08, 0.26, fm + 0.2, 0.42, 0.16, C.holz, { snow: 0.5 });
  for (const s of [-1, 1]) g.box(0.08, 0.42, 0.22, fm + 0.2 + s * 0.65, 0, 0.16, C.eisen, o);
  tyre(g, 0.3, 0.11, x0 + 0.5, 0.41, 0.14, { rx: -0.14 });
  tyre(g, 0.3, 0.11, x0 + 1, 0.41, 0.16, { rx: -0.14 });
});
export const hall: Model = {
  ...still,
  name: 'Fahrzeughalle',
  area: { x0: -5.9, x1: 5.9, z0: -2.46, z1: 3.05, top: 5.3 },
  base: (g) => {
    const o = { snow: 0 };
    // Halle: Rückwand, Seiten, drei Pfeiler, Sturz, Giebel
    g.box(HALF * 2, EAVE, 0.16, MID, 0, -Z + 0.08, C.ziegel, o);
    g.box(0.16, EAVE, Z * 2 - 0.1, W1 - 0.08, 0, -0.05, C.ziegel, o);
    g.box(0.16, EAVE, Z * 2 - 0.1, WM + 0.08, 0, -0.05, C.ziegel, o);
    for (const x of [WM + 0.15, MID, W1 - 0.15]) {
      g.box(x === MID ? 0.36 : 0.3, HEAD, 0.34, x, 0, Z - 0.17, C.ziegel, o);
      g.box(x === MID ? 0.44 : 0.37, 0.34, 0.4, x, 0, Z - 0.17, C.sockel, { snow: 0.2 });
    }
    g.box(HALF * 2, EAVE - HEAD, 0.26, MID, HEAD, Z - 0.13, C.ziegel, o);
    g.box(HALF * 2 + 0.04, 0.12, 0.32, MID, HEAD - 0.02, Z - 0.13, C.stein, { snow: 0.3 });
    for (const s of [-1, 1]) gable(g, HALF, RIDGE - EAVE, MID, EAVE, s * (Z - 0.13), 0.24, C.ziegel, o);
    saddle(g, 'z', -Z - 0.2, Z + 0.24, MID, HALF + 0.24, EAVE - 0.11, RIDGE, 0.13);
    // Flache Auffahrt vor jedem Tor
    for (const [a, b] of GATES) g.box(b - a, 0.12, 0.92, (a + b) / 2, FLOOR - 0.265, Z + 0.33, C.sockel, { rx: 0.31, snow: 0.35 });
    for (const [x, s] of [[-1.24, 1], [1.76, -1], [2.24, 1], [5.24, -1]] as const) leaf(g, x, s);
    // Pausenraum: Putz auf Ziegelsockel, Tür und breites Fenster offen
    const wall = (a: number, b: number, y0: number, y1: number) => void g.box(b - a, y1 - y0, 0.14, (a + b) / 2, y0, Z - 0.07, C.putz, o);
    wall(W0, DOOR[0], 0, LOW);
    wall(DOOR[1], PANE[0], 0, LOW);
    wall(PANE[1], WM, 0, LOW);
    wall(DOOR[0], DOOR[1], 2.02, LOW);
    wall(PANE[0], PANE[1], 0, 0.78);
    wall(PANE[0], PANE[1], 2.12, LOW);
    g.box(0.14, LOW, Z * 2 - 0.14, W0 + 0.07, 0, -0.07, C.putz, o);
    g.box(WM - W0, LOW, 0.14, (W0 + WM) / 2, 0, -Z + 0.07, C.putz, o);
    g.at(W0 + 0.07, LOW, 0, -Math.PI / 2, () => gable(g, Z, PEAK - LOW - 0.1, 0, 0, 0, 0.14, C.putz, o));
    saddle(g, 'x', W0 - 0.22, WM, 0, Z + 0.24, LOW - 0.1, PEAK);
    // Schornstein des Kanonenofens
    g.box(0.44, 1.35, 0.44, -4.9, 3.0, -0.75, C.ziegelDunkel, o);
    g.box(0.56, 0.1, 0.56, -4.9, 4.35, -0.75, C.stein);
  },
  detail: (g) => {
    bricks(g, WM, W1, HEAD + 0.12, EAVE, Z, 26);
    times(34, (i) => {
      const x = (((i * 37) % 34) / 34 - 0.5) * HALF * 1.5, y = EAVE + 0.1 + ((i * 13) % 14) * 0.1;
      if (Math.abs(x) < HALF * (1 - (y + 0.12 - EAVE) / (RIDGE - EAVE)) - 0.2) mark(g, 0.2, 0.08, MID + x, y, Z - 0.004, i % 3 ? C.ziegelDunkel : 0xbd6d50, { snow: 0 });
    });
    g.at(W1, 0, 0, Math.PI / 2, () => bricks(g, -Z, Z, 0.4, EAVE - 0.2, 0, 34, 300));
    // Steinquader am rechten Eck, Prellsteine an den Toren
    times(7, (i) => g.box(i % 2 ? 0.22 : 0.3, 0.2, 0.05, W1 - (i % 2 ? 0.1 : 0.14), 0.42 + i * 0.36, Z + 0.005, C.stein, { snow: 0 }));
    for (const x of [WM + 0.1, MID, W1 - 0.05]) g.cyl(0.07, 0.13, 0.42, x, 0, Z + 0.13, C.stein, { snow: 0.4 }, 8);
    /* Stern aus acht Schneeschaufeln, das Werk des Bauhofs */
    g.at(MID, 4.04, Z + 0.07, 0, () => dry((f) => {
      times(8, (i) => {
        const a = (i / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), r = i % 2 ? 0.8 : 0.93;
        f.beam([s * 0.12, c * 0.12, i % 2 ? 0 : 0.02], [s * 0.5 * r, c * 0.5 * r, i % 2 ? 0 : 0.02], 0.022, C.holz);
        const x = s * 0.64 * r, y = c * 0.64 * r;
        f.box(0.26 * r, 0.3 * r, 0.03, x, y - 0.15 * r, i % 2 ? 0 : 0.02, i % 2 ? C.senf : 0x3f86c4, { rz: -a });
        f.box(0.05, 0.24 * r, 0.02, x, y - 0.12 * r, 0.035, C.weiss, { rz: -a });
        f.box(0.27 * r, 0.035, 0.05, s * 0.8 * r, c * 0.8 * r - 0.0175, i % 2 ? 0 : 0.02, C.stahl, { rz: -a });
        f.ball(0.036, s * 0.4 * r, c * 0.4 * r, 0.06, C.birne, lit(3.6), 6);
      });
      f.cyl(0.17, 0.17, 0.07, 0, -0.035, 0.03, C.senf, { rx: Math.PI / 2 }, 16);
      f.cyl(0.12, 0.12, 0.05, 0, -0.025, 0.08, C.leucht, { rx: Math.PI / 2, glow: 2.8 }, 14);
    })(g));
    g.at(0, 0, -Z, Math.PI, () => rueckseite(g));
    // Lichterkette an den Giebelkanten, Girlande am Pausenraum
    for (const s of [-1, 1]) chain(g, [MID + s * (HALF + 0.12), EAVE - 0.08, Z + 0.27], [MID, RIDGE - 0.04, Z + 0.27], 13, 0);
    fir(g, [W0 - 0.1, LOW - 0.12, Z + 0.27], [WM - 0.1, LOW - 0.12, Z + 0.27], 18, 0.12);
    chain(g, [W0 - 0.1, LOW - 0.14, Z + 0.32], [WM - 0.1, LOW - 0.14, Z + 0.32], 12, 0.12);
    dry((f) => {
      // Torlampen
      for (const x of [WM + 0.15, MID, W1 - 0.15]) {
        f.beam([x, 2.62, Z], [x, 2.66, Z + 0.3], 0.018, C.dunkel);
        f.cyl(0.04, 0.16, 0.13, x, 2.5, Z + 0.3, C.eisen, {}, 12);
        f.ball(0.07, x, 2.5, Z + 0.3, C.birne, { glow: 3.8 }, 8);
      }
      // Tür: untere Hälfte zu, obere steht offen
      const dm = (DOOR[0] + DOOR[1]) / 2, dw = DOOR[1] - DOOR[0];
      f.box(dw, 0.95, 0.07, dm, SOLE, Z - 0.05, C.eisen);
      for (const s of [-1, 1]) f.beam([dm - s * 0.36, 0.2, Z - 0.005], [dm + s * 0.36, 0.92, Z - 0.005], 0.026, 0x4a8070);
      f.box(dw + 0.06, 0.05, 0.19, dm, SOLE + 0.95, Z - 0.03, C.holz);
      for (const x of DOOR) f.box(0.09, 2.02, 0.2, x, 0, Z - 0.05, C.creme);
      f.box(dw + 0.18, 0.1, 0.2, dm, 1.98, Z - 0.05, C.creme);
      // Schwelle und Fußabstreifer aus einem alten Besen
      f.box(dw, SOLE + 0.005, 0.3, dm, 0, Z - 0.02, C.stein);
      f.box(0.72, 0.03, 0.28, dm, 0, Z + 0.26, 0x8a6a3a);
      // Kranz aus einer Radmutter und Handschuhen: an der Tür hängt der kleine Reifen
      tyre(f, 0.17, 0.055, dm, 0.62, Z + 0.03);
      times(9, (i) => f.ball(0.05, dm + Math.cos(i * 0.698) * 0.17, 0.62 + Math.sin(i * 0.698) * 0.17, Z + 0.075, i % 3 ? C.tanne : WARE.band, {}, 6));
      // Fensterrahmen und Bank mit Kannen
      const pw = PANE[1] - PANE[0], pm = (PANE[0] + PANE[1]) / 2;
      for (const x of [PANE[0], pm, PANE[1]]) f.box(0.08, 1.36, 0.15, x, 0.77, Z - 0.055, C.creme);
      f.box(pw + 0.08, 0.08, 0.15, pm, 2.08, Z - 0.055, C.creme);
      f.box(pw, 0.045, 0.1, pm, 1.72, Z - 0.06, C.creme);
      f.box(pw + 0.2, 0.06, 0.34, pm, 0.74, Z + 0.02, C.stein);
      for (const [x, c] of [[-3.45, WARE.band], [-2.3, 0x3f78b8]] as const) {
        f.cyl(0.085, 0.1, 0.16, x, 0.8, Z + 0.05, c, {}, 12);
        f.ball(0.05, x, 0.97, Z + 0.05, c, { sy: 0.7 }, 8);
        f.beam([x + 0.08, 0.86, Z + 0.05], [x + 0.18, 0.96, Z + 0.05], 0.018, c);
        ring(f, 0.05, 0.012, x - 0.12, 0.88, Z + 0.05, c);
      }
      times(3, (i) => f.cyl(0.035, 0.03, 0.07, -3.05 + i * 0.14, 0.8, Z + 0.08, [C.weiss, C.senf, C.tanne][i]!, {}, 8));
      // Schild trägt eine Leiste
      f.box(4.72, 0.5, 0.05, MID, 2.72, Z + 0.035, C.holzDunkel);
      // Laterne neben der Tür
      f.beam([-3.9, 2.3, Z], [-3.9, 2.3, Z + 0.22], 0.018, C.dunkel);
      f.cyl(0.03, 0.12, 0.1, -3.9, 2.18, Z + 0.22, C.eisen, {}, 12);
      f.ball(0.055, -3.9, 2.18, Z + 0.22, C.birne, { glow: 3.8 }, 8);
      // Schornsteinrohr mit Hut
      f.cyl(0.1, 0.1, 0.3, -4.9, 4.45, -0.75, C.dunkel, {}, 10);
    })(g);
    // Haltebänder am Tor: Schneestangen in rot-weiß
    for (const x of [W1 + 0.13]) times(6, (i) => g.cyl(0.028, 0.028, 0.32, x, i * 0.32, Z + 0.12, i % 2 ? C.weiss : WARE.band, { snow: 0 }, 7));
  },
  lamps: [
    // Nur was vor dem Haus leuchtet. Drinnen gilt `rooms`.
    { x: -3.9, y: 2.2, z: 2.9, r: 3.8, color: C.warm, power: 0.7 }, { x: 0.2, y: 2.4, z: 3.1, r: 4.6, color: C.warm, power: 0.6 }, { x: 4, y: 2.4, z: 3.1, r: 4.6, color: C.warm, power: 0.6 }, { x: MID, y: 2, z: -Z - 1.2, r: 4.6, color: C.warm, power: 0.6 },
  ],
  signs: [{ text: 'Bauhof & Winterdienst', w: 4.6, h: 0.42, o: { bg: '#d08a2c', fg: '#1f1a14' }, at: [MID, 2.97, Z + 0.066], ry: 0 }, { text: 'Gute Fahrt! Hier winkt der Winterdienst', w: 3.4, h: 0.4, o: { bg: '#f5ecd8', fg: '#1f1a14' }, at: [MID, 0.62, -Z - 0.08], ry: Math.PI }],
  smokes: [[-4.9, 4.85, -0.75]],
};

/* ------------------------------------------------------------ Raumlicht */
const LAMPS = [-0.75, 1.3, 3.0, 4.5] as const, TABLE = { x: -2.81, z: 0.55, top: SOLE + 0.62 } as const, STOVE = { x: -4.9, z: -0.75 } as const;
const BENCH = -Z + 0.52;
const span = ([a, b]: readonly [number, number]) => ({ w: b - a, x: (a + b) / 2 });
/** Fahrzeughalle und Pausenraum, von der Hallenmitte aus gemessen */
export const rooms: readonly InteriorPlan[] = [
  {
    box: { x0: WM + 0.17, x1: W1 - 0.17, y0: 0.04, y1: RIDGE - 0.1, z0: -Z + 0.18, z1: Z - 0.1 },
    lights: [
      ...GATES.map(span).map(({ w, x }) => ({ kind: 'fenster', at: [x, (FLOOR + HEAD) / 2, Z - 0.1], size: [w, HEAD - FLOOR], ry: Math.PI }) as const),
      ...LAMPS.map((x) => ({ kind: 'lampe', at: [x, 2.48, 0.7], power: 0.95 }) as const),
      { kind: 'lampe', at: [PIT.x + 0.3, 0.26, 1.2], power: 0.16 },
      // Kocher und Warnleuchte laufen auf Gas und Batterie, die Sturmlaterne übernimmt bei Stromausfall.
      { kind: 'ofen', at: [3.7, FLOOR + 0.9, BENCH + 0.2], power: 0.1 },
      { kind: 'kerze', at: [4.35, FLOOR + 1.07, BENCH + 0.22], color: C.leucht, power: 0.12, on: () => 1 },
      { kind: 'kerze', at: [5.02, FLOOR + 1.0, BENCH + 0.12], power: 0.7 },
    ],
  },
  {
    box: { x0: W0 + 0.16, x1: WM - 0.02, y0: SOLE, y1: LOW - 0.04, z0: -Z + 0.18, z1: Z - 0.1 },
    lights: [
      { kind: 'fenster', at: [span(PANE).x, 1.45, Z - 0.1], size: [span(PANE).w, 1.34], ry: Math.PI },
      { kind: 'fenster', at: [span(DOOR).x, 1.52, Z - 0.1], size: [span(DOOR).w, 0.94], ry: Math.PI },
      { kind: 'lampe', at: [TABLE.x, 1.66, TABLE.z], power: 1.2 },
      { kind: 'ofen', at: [STOVE.x, SOLE + 0.4, STOVE.z + 0.36], power: 0.8 },
      { kind: 'kerze', at: [TABLE.x + 0.02, TABLE.top + 0.26, TABLE.z - 0.04], power: 0.3 },
    ],
  },
];

/** Böden, Wände und Decken beider Räume. Gehört ins feste Netz, damit die Tore auch aus der Ferne nicht leer sind. */
export const shell: Draw = (g) => {
  const x0 = WM + 0.16, x1 = W1 - 0.16, back = -Z + 0.17, deep = Z * 2 - 0.3, OIL = 0x5f8a78, CREME = 0xf0dcae;
  // Betonplatten um die Grube, jede anders ausgeblichen
  const slabs = (a: number, b: number, c: number, d: number, nx: number, nz: number): void => {
    g.box(b - a, FLOOR - 0.012, d - c, (a + b) / 2, 0, (c + d) / 2, 0x6f6558);
    const w = (b - a) / nx, l = (d - c) / nz;
    times(nx * nz, (i) => g.box(w - 0.025, 0.016, l - 0.025, a + w * ((i % nx) + 0.5), FLOOR - 0.016, c + l * (Math.floor(i / nx) + 0.5), [0xb8a78f, 0xac9c86, 0xc0b099, 0xb1a28c][(i * 5 + nz) % 4]!));
  };
  g.stuff = 'stein';
  slabs(x0, PIT.x - PIT.w, -Z + 0.1, Z - 0.1, 1, 4);
  slabs(PIT.x + PIT.w, x1, -Z + 0.1, Z - 0.1, 4, 4);
  slabs(PIT.x - PIT.w, PIT.x + PIT.w, -Z + 0.1, PIT.z0, 1, 1);
  slabs(PIT.x - PIT.w, PIT.x + PIT.w, PIT.z1, Z - 0.1, 1, 1);
  // Ölsockel auf Mauerwerk, darüber Putz, dazwischen ein Strich
  const wall = (w: number, h: number): void => {
    g.box(w, 1.1, 0.02, 0, FLOOR, 0, OIL, { stuff: 'mauer' });
    g.box(w, 0.045, 0.026, 0, FLOOR + 1.1, 0, 0x3f6456, { stuff: 'lack' });
    g.box(w, h - FLOOR - 1.145, 0.02, 0, FLOOR + 1.145, 0, CREME, { stuff: 'putz' });
  };
  g.at(MID, 0, back, 0, () => wall(x1 - x0, EAVE));
  for (const [x, s] of [[x0 + 0.005, 1], [x1 - 0.005, -1]] as const) g.at(x, 0, -0.05, (s * Math.PI) / 2, () => wall(deep, EAVE));
  gable(g, HALF - 0.16, RIDGE - EAVE - 0.12, MID, EAVE - 0.005, back, 0.02, CREME, { stuff: 'putz' });
  const slope = Math.atan2(RIDGE - EAVE, HALF);
  for (const s of [-1, 1]) g.box(HALF / Math.cos(slope), 0.03, Z * 2 - 0.2, MID + (s * HALF) / 2, (EAVE + RIDGE) / 2 - 0.1, 0, 0x9a6a3e, { rz: -slope * s, stuff: 'latten' });
  // Pausenraum: Dielen, Täfelung, Bretterdecke
  const a = W0 + 0.15, b = WM - 0.01, m = (a + b) / 2, n = 11, w = (b - a) / n;
  g.box(b - a, SOLE - 0.012, deep, m, 0, 0, C.holzDunkel);
  times(n, (i) => g.box(w - 0.012, 0.016, deep, a + w * (i + 0.5), SOLE - 0.016, 0, [0xa8743f, 0x9b6937, 0xb27f49, 0xa06d3b][(i * 3) % 4]!, { stuff: 'holz' }));
  const lined = (l: number): void => {
    g.box(l, 0.95, 0.03, 0, SOLE, 0, 0x9c4a34, { stuff: 'latten' });
    g.box(l, LOW - SOLE - 0.98, 0.02, 0, SOLE + 0.95, 0, 0xf3dcaa, { stuff: 'putz' });
    g.box(l, 0.05, 0.05, 0, SOLE + 0.95, 0.015, C.creme, { stuff: 'holz' });
    g.box(l, 0.09, 0.03, 0, SOLE, 0.015, 0x74331f, { stuff: 'holz' });
  };
  g.at(m, 0, -Z + 0.155, 0, () => lined(b - a));
  for (const [x, s] of [[a, 1], [b, -1]] as const) g.at(x, 0, 0, (s * Math.PI) / 2, () => lined(deep));
  g.box(b - a, 0.03, deep, m, LOW - 0.035, 0, 0xc09462, { stuff: 'bretter' });
  for (const z of [-0.9, 0.75]) g.box(b - a, 0.12, 0.12, m, LOW - 0.15, z, C.holzDunkel, { stuff: 'holz' });
  g.stuff = 'lack';
};

/* ------------------------------------------------------------ Werkstatt */
const tool = (f: Geo, x: number, y: number, i: number): void => {
  // Umriss auf der Wand, davor das Werkzeug. Jedes fünfte fehlt, sein Umriss bleibt.
  // Werkzeuge, die einander überdecken, sind verschieden dick.
  let thick = i < 5 ? 0.03 : 0.038;
  const gone = i % 5 === 3, put = (w: number, h: number, dx: number, dy: number, c: number, stuff: Stuff = c === C.stahl ? 'metall' : c === C.holz ? 'holz' : 'lack') => {
    mark(f, w + 0.05, h + 0.05, x + dx, y + dy, 0.006, C.weiss);
    mark(f, w, h, x + dx, y + dy, 0.012, 0x35544c);
    if (!gone) f.box(w, h, thick, x + dx, y + dy - h / 2, 0.03, c, { stuff });
    thick += 0.004;
  };
  if (i % 4 === 0) { put(0.05, 0.36, 0, -0.04, C.holz); put(0.19, 0.09, 0, 0.17, C.dunkel); }
  else if (i % 4 === 1) { put(0.05, 0.38, 0, 0, C.stahl); put(0.13, 0.08, 0, 0.19, C.stahl); }
  else if (i % 4 === 2) { put(0.34, 0.11, 0.02, 0.05, C.stahl); put(0.11, 0.15, -0.17, 0.05, C.tor); }
  else { put(0.04, 0.26, -0.04, 0, C.senf); put(0.04, 0.32, 0.05, 0, C.tor); }
};
/** Fleck auf dem Boden: Pfütze, Öl, Farbe */
const spill = (f: Geo, x: number, y: number, z: number, r: number, c: number, sz = 0.7, ry = 0): void => void f.cyl(r, r, 0.006, x, y, z, c, { sz, ry }, 9);
/** Schraubstock, Werkbank, Werkzeugwand, Grube, Flockes Ersatzteile. Teilt den Ursprung mit der Halle. */
export const workshop: Draw = (f) => {
  const back = -Z + 0.18, x0 = WM + 0.17, x1 = W1 - 0.17, top = FLOOR + 0.81;
  /* Grube mit Stufen, Warnkante und Handlampe */
  f.stuff = 'stein';
  for (const s of [-1, 1]) {
    f.box(0.02, FLOOR - 0.02, PIT.z1 - PIT.z0, PIT.x + s * (PIT.w - 0.01), 0.02, (PIT.z0 + PIT.z1) / 2, 0x7a8a86);
    times(14, (i) => f.box(0.1, 0.02, (PIT.z1 - PIT.z0) / 14, PIT.x + s * (PIT.w + 0.05), FLOOR, PIT.z0 + ((i + 0.5) * (PIT.z1 - PIT.z0)) / 14, i % 2 ? C.senf : C.dunkel, { stuff: 'lack' }));
  }
  f.box(PIT.w * 2 - 0.04, 0.02, PIT.z1 - PIT.z0 - 0.02, PIT.x, 0.02, (PIT.z0 + PIT.z1) / 2, 0x5a544c);
  times(2, (i) => f.box(PIT.w * 1.84, 0.1 * (2 - i), 0.18, PIT.x, 0.02, PIT.z0 + 0.1 + i * 0.18, C.sockel));
  f.stuff = 'lack';
  f.ball(0.05, PIT.x + 0.33, 0.24, 1.2, C.birne, lit(4), 7);
  f.cyl(0.03, 0.045, 0.09, PIT.x + 0.35, 0.28, 1.2, C.senf, { rz: -0.4 }, 7);
  f.beam([PIT.x + 0.38, 0.36, 1.2], [PIT.x + 0.62, FLOOR + 0.02, 1.32], 0.01, C.dunkel);
  f.beam([PIT.x + 0.62, FLOOR + 0.01, 1.32], [2.0, FLOOR + 0.01, 1.62], 0.01, C.dunkel);
  /* Werkbank vor der Werkzeugwand */
  f.stuff = 'holz';
  times(3, (i) => f.box(2.9, 0.09, 0.2, 3.75, FLOOR + 0.72, BENCH + (i - 1) * 0.207, [C.holz, 0xab7a46, 0xc08e58][i]!));
  for (const x of [2.45, 3.75, 5.05]) f.box(0.12, 0.72, 0.5, x, FLOOR, BENCH, C.holzDunkel);
  f.box(2.6, 0.04, 0.49, 3.75, FLOOR + 0.2, BENCH, C.holzDunkel);
  times(4, (i) => crate(f, 0.42, 0.26, 0.38, 2.78 + i * 0.6, FLOOR + 0.24, BENCH, 0, i % 2 ? C.stahl : undefined));
  f.at(3.75, FLOOR + 1.36, back + 0.01, 0, () => {
    f.box(3, 1.02, 0.02, 0, -0.42, 0, 0x4b7568, { stuff: 'bretter' });
    f.at(0, 0, 0.012, 0, () => times(10, (i) => tool(f, -1.25 + (i % 5) * 0.62, i < 5 ? 0.3 : -0.14, i)));
  });
  f.stuff = 'lack';
  girlande(f, [[2.2, 2.32, back + 0.06], [2.95, 2.24, back + 0.08], [3.75, 2.32, back + 0.06], [4.55, 2.24, back + 0.08], [5.3, 2.32, back + 0.06]], 0.11, { seed: 61, kugel: 0.5, licht: 0.4 });
  // Auf der Bank: Schraubstock mit eingespanntem Stern, Teekessel auf dem Kocher, halbfertige Rentiernase
  f.stuff = 'metall';
  f.box(0.2, 0.12, 0.3, 2.65, top, BENCH + 0.1, 0x3f6f96);
  for (const s of [-1, 1]) f.box(0.24, 0.13, 0.06, 2.65, FLOOR + 0.92, BENCH + 0.1 + s * 0.06, 0x3f6f96);
  f.beam([2.65, FLOOR + 0.9, BENCH + 0.2], [2.65, FLOOR + 0.9, BENCH + 0.33], 0.02, C.stahl);
  f.beam([2.54, FLOOR + 0.88, BENCH + 0.33], [2.76, FLOOR + 0.92, BENCH + 0.33], 0.012, C.stahl);
  times(4, (i) => f.box(0.055, 0.34, 0.03, 2.65, FLOOR + 1.0, BENCH + 0.1, C.messing, { rz: (i * Math.PI) / 4 }));
  // Messingspäne, vom Feilen
  times(9, (i) => f.box(0.03, 0.008, 0.012, 2.82 + scatter(i) * 0.3, top, BENCH + 0.02 + scatter(i + 20) * 0.26, C.messing, { ry: i }));
  f.cyl(0.14, 0.16, 0.06, 3.7, top, BENCH, C.dunkel, {}, 12);
  ring(f, 0.09, 0.02, 3.7, FLOOR + 0.88, BENCH, 0xff7a2a, { rx: Math.PI / 2, glow: -1.6 });
  f.cyl(0.1, 0.15, 0.17, 3.7, FLOOR + 0.9, BENCH, C.tor, {}, 14);
  f.ball(0.1, 3.7, FLOOR + 1.07, BENCH, C.tor, { sy: 0.4 }, 10);
  f.ball(0.024, 3.7, FLOOR + 1.12, BENCH, C.dunkel, {}, 6);
  f.beam([3.82, FLOOR + 0.98, BENCH], [3.95, FLOOR + 1.1, BENCH + 0.02], 0.022, C.tor);
  ring(f, 0.11, 0.014, 3.7, FLOOR + 1.12, BENCH, C.dunkel);
  f.stuff = 'lack';
  beacon(f, 4.35, top, BENCH + 0.08, 1.1, -0.9);
  times(3, (i) => f.cyl(0.05, 0.05, 0.11, 4.62 + i * 0.13, top, BENCH - 0.05, [WARE.band, C.senf, C.tanne][i]!, {}, 8));
  // Becher auf seinem eigenen Rand, daneben der von gestern
  for (const [x, z] of [[4.02, 0.15], [3.36, 0.2]] as const) ring(f, 0.045, 0.004, x, top + 0.001, BENCH + z, 0x6b452b, { rx: Math.PI / 2 });
  f.cyl(0.05, 0.042, 0.1, 3.36, top, BENCH + 0.2, C.weiss, {}, 9);
  f.cyl(0.042, 0.042, 0.004, 3.36, top + 0.098, BENCH + 0.2, 0x5a3018, {}, 9);
  polster(f, 0.26, 0.03, 0.17, 3.1, top, BENCH + 0.15, 0x9c4a34, { ry: 0.5 });
  // Sturmlaterne
  f.at(5.02, top, BENCH + 0.02, 0.4, () => {
    f.cyl(0.075, 0.09, 0.06, 0, 0, 0, C.tor, { stuff: 'metall' }, 10);
    f.cyl(0.055, 0.055, 0.13, 0, 0.06, 0, C.birne, lit(2.6), 9);
    f.cyl(0.035, 0.085, 0.07, 0, 0.19, 0, C.tor, { stuff: 'metall' }, 10);
    for (const s of [-1, 1]) f.beam([s * 0.08, 0.04, 0], [s * 0.07, 0.24, 0], 0.008, C.dunkel);
    ring(f, 0.075, 0.008, 0, 0.25, 0, C.dunkel);
  });
  /* Flockes Ecke: Winterketten, Ersatzschild, Reifen, Fass */
  f.at(x1 - 0.03, 0, 0.35, -Math.PI / 2, () => {
    f.box(1.7, 0.07, 0.05, 0, FLOOR + 1.86, 0.02, C.holzDunkel, { stuff: 'holz' });
    f.stuff = 'metall';
    times(4, (i) => {
      const x = -0.6 + i * 0.4;
      f.cyl(0.02, 0.02, 0.12, x, FLOOR + 1.83, 0.08, C.dunkel, { rx: Math.PI / 2 }, 6);
      if (i === 3) return; // eine Kette ist im Einsatz
      times(9, (k) => f.box(k % 2 ? 0.05 : 0.022, 0.13, k % 2 ? 0.022 : 0.05, x + Math.sin((k / 9) * Math.PI * 2) * 0.12, FLOOR + 1.555 + Math.cos((k / 9) * Math.PI * 2) * 0.23, 0.07, C.stahl, { rz: -(k / 9) * Math.PI * 2 - Math.PI / 2 }));
    });
    // Ersatzschild lehnt an der Wand
    times(5, (i) => f.box(1.8, 0.14, 0.05, 0.05, FLOOR + 0.02 + i * 0.14, 0.44 - Math.sin(i * 0.72) * 0.1 - i * 0.05, i % 2 ? C.weiss : WARE.band, { rx: -0.25 }));
  });
  f.stuff = 'lack';
  for (const [x, y] of [[2.55, 0], [2.5, 0.2], [2.57, 0.4]] as const) {
    tyre(f, 0.24, 0.1, x, FLOOR + 0.11 + y, 0.95, { rx: Math.PI / 2 });
    f.cyl(0.15, 0.15, 0.07, x, FLOOR + 0.075 + y, 0.95, C.stahl, { stuff: 'metall' }, 10);
  }
  // Ein Fäustling liegt zum Trocknen auf den Reifen, der andere wird gesucht.
  f.ball(0.075, 2.6, FLOOR + 0.64, 1.02, C.tanne, { sy: 0.45, sz: 1.5, ry: 0.5, stuff: 'stoff' }, 8);
  f.cyl(0.05, 0.05, 0.07, 2.54, FLOOR + 0.605, 0.91, C.creme, { rx: Math.PI / 2, ry: 0.5, sz: 0.6, stuff: 'stoff' }, 8);
  f.cyl(0.24, 0.24, 0.66, 1.5, FLOOR, -1.6, 0x3f6f96, { stuff: 'metall' }, 16);
  for (const y of [0.18, 0.42]) f.cyl(0.255, 0.255, 0.035, 1.5, FLOOR + y, -1.6, 0x35607f, { stuff: 'metall' }, 16);
  spill(f, 1.62, FLOOR, -1.25, 0.2, 0x4d463d);
  // Nasse Reifenspuren, vor dem Stellplatz eine Pfütze
  for (const x of [3.35, 4.45]) times(6, (i) => f.box(0.2, 0.004, 0.13, x + scatter(i + x) * 0.03, FLOOR, 1.96 - i * 0.24, 0x85796a, { ry: 0.08 * (scatter(i) - 0.5) }));
  for (const [x, z, r] of [[3.42, 0.34, 0.22], [3.6, 0.24, 0.15], [3.24, 0.42, 0.12], [4.42, 0.42, 0.13]] as const) spill(f, x, FLOOR + 0.002, z, r, 0x857b6e, 0.65, x);
  // Frisch gestrichen: Topf, Pinsel und die Tropfen vom Schlitten bis dahin
  f.cyl(0.1, 0.09, 0.15, 1.28, FLOOR, 0.62, C.stahl, { stuff: 'metall' }, 11);
  f.cyl(0.088, 0.088, 0.006, 1.28, FLOOR + 0.146, 0.62, 0xb5261f, {}, 11);
  f.beam([1.2, FLOOR + 0.17, 0.62], [1.5, FLOOR + 0.2, 0.7], 0.014, C.holz, { stuff: 'holz' });
  for (const [x, z, r] of [[0.98, 0.5, 0.028], [1.06, 0.6, 0.018], [1.16, 0.44, 0.022], [1.42, 0.74, 0.035]] as const) spill(f, x, FLOOR + 0.001, z, r, 0xb5261f, 1);
  // Besen in der Ecke, das Häufchen davor kommt gleich dran
  f.beam([x0 + 0.28, FLOOR + 0.2, -1.3], [x0 + 0.1, FLOOR + 1.45, -1.78], 0.018, C.holz, { stuff: 'holz' });
  f.box(0.34, 0.07, 0.08, x0 + 0.29, FLOOR + 0.13, -1.26, C.holzDunkel, { stuff: 'holz' });
  f.box(0.32, 0.13, 0.07, x0 + 0.3, FLOOR, -1.24, 0xc49a52, { stuff: 'stoff' });
  f.cone(0.13, 0.06, x0 + 0.46, FLOOR, -0.95, 0xcfa86a, {}, 9);
  times(8, (i) => f.box(0.035, 0.008, 0.02, x0 + 0.3 + scatter(i) * 0.4, FLOOR, -1.05 + scatter(i + 9) * 0.35, 0xcfa86a, { ry: i }));
  // Auftragstafel: Bilder statt Text, der Schlitten ist rot umrandet
  f.at(0.2, FLOOR + 1.5, back + 0.012, 0, () => {
    f.box(1.7, 0.86, 0.03, 0, -0.36, -0.002, C.holzDunkel, { stuff: 'holz' });
    mark(f, 1.58, 0.74, 0, 0.07, 0.018, 0x2b3a34);
    times(6, (i) => {
      const x = -0.52 + (i % 3) * 0.52, y = i < 3 ? 0.24 : -0.1;
      mark(f, 0.4, 0.27, x, y, 0.022 + (i % 2) * 0.002, i === 1 ? C.senf : C.papier, { rz: (i % 3 - 1) * 0.05 });
      if (i === 1) {
        // Schlitten von der Seite, daneben 24
        mark(f, 0.17, 0.07, x - 0.04, y + 0.02, 0.03, C.tor);
        mark(f, 0.25, 0.018, x - 0.03, y - 0.05, 0.03, C.dunkel);
        mark(f, 0.018, 0.09, x + 0.1, y - 0.01, 0.03, C.dunkel, { rz: -0.4 });
      } else {
        mark(f, 0.2, 0.08, x - 0.04, y + 0.01, 0.03, [WARE.papier, 0, C.warn, C.tanne, WARE.band, C.senf][i]!);
        for (const s of [-1, 1]) dot(f, 0.026, x - 0.04 + s * 0.06, y - 0.045, 0.031, C.dunkel);
      }
      if (i !== 1 && i !== 4) for (const [w, r, dx, dy] of [[0.05, -0.8, 0.12, -0.05], [0.11, 0.8, 0.165, -0.03]] as const) mark(f, w, 0.018, x + dx, y + dy, 0.034, 0x3f9a62, { rz: r });
    });
  });
  // Dachbinder und Lampen
  f.stuff = 'holz';
  for (const z of [-1.1, 0.7]) {
    f.box(x1 - x0, 0.12, 0.12, MID, EAVE - 0.1, z, C.holzDunkel);
    f.box(0.11, RIDGE - EAVE - 0.2, 0.11, MID, EAVE, z, C.holzDunkel);
    for (const s of [-1, 1]) f.beam([MID + s * 0.06, EAVE + 0.1, z], [MID + s * 1.5, EAVE + 0.82, z], 0.05, C.holzDunkel);
  }
  f.stuff = 'lack';
  for (const x of LAMPS) shade(f, x, 2.55, 0.7, EAVE - 0.08, C.eisen, 0.22);
};

/* ----------------------------------------------------------- Pausenraum */
/** Plätze im Haus: Kartentisch und Telefon */
/** Sitzhöhe der beiden Hocker */
export const STOOL = SOLE + 0.3;
export const SEATS = { sepp: [-3.42, 0.55, Math.PI / 2], bruno: [-2.2, 0.55, -Math.PI / 2], phone: [-3.6, -1.35, 0.35] } as const;
/** Kanonenofen: Hinter dem Rost brennt es auch ohne Netz. */
function stove(f: Geo): void {
  f.at(STOVE.x, SOLE, STOVE.z, 0.25, () => {
    f.box(0.95, 0.02, 0.95, 0.02, 0, 0.12, 0x5d5a55, { stuff: 'stein' });
    f.stuff = 'metall';
    for (const [x, z] of [[-0.17, 0.17], [0.17, 0.17], [-0.17, -0.17], [0.17, -0.17]] as const) f.cyl(0.03, 0.02, 0.12, x, 0.01, z, C.dunkel, {}, 6);
    f.cyl(0.25, 0.28, 0.6, 0, 0.12, 0, 0x2f3236, {}, 16);
    for (const y of [0.14, 0.6]) f.cyl(0.285, 0.285, 0.04, 0, y, 0, 0x3f4348, {}, 16);
    f.cyl(0.3, 0.3, 0.05, 0, 0.72, 0, 0x3a3d40, {}, 16);
    f.cyl(0.08, 0.08, LOW - SOLE - 0.79, 0, 0.77, 0, 0x33363a, {}, 12);
    for (const y of [0.78, 1.3, 2.0]) f.cyl(0.095, 0.095, 0.035, 0, y, 0, 0x4a4e53, {}, 12);
    // Feuertür
    f.box(0.3, 0.27, 0.05, 0, 0.22, 0.255, 0x3f4348);
    f.box(0.22, 0.19, 0.02, 0, 0.26, 0.276, 0x7a2410, { glow: -1.3 });
    times(5, (i) => f.ball(0.024, -0.076 + i * 0.038, 0.31 + (i % 2) * 0.022, 0.284, i % 2 ? 0xffb040 : 0xff7a24, { sy: 2.1 + (i % 3) * 0.5, sz: 0.3, glow: -2.4 }, 6));
    times(4, (i) => f.box(0.012, 0.19, 0.012, -0.066 + i * 0.044, 0.26, 0.296, C.dunkel));
    f.ball(0.02, 0.13, 0.35, 0.29, C.messing, {}, 6);
    f.box(0.2, 0.05, 0.02, 0, 0.145, 0.285, 0x2a1a14);
    f.stuff = 'lack';
    // Asche, Bratapfel auf der Platte
    times(6, (i) => f.ball(0.014, -0.15 + scatter(i) * 0.3, 0.022, 0.36 + scatter(i + 5) * 0.14, 0x8d8780, { sy: 0.4 }, 5));
    f.cyl(0.1, 0.08, 0.02, 0.12, 0.77, 0.1, C.weiss, {}, 10);
    f.ball(0.055, 0.12, 0.835, 0.1, 0xa8352a, { sy: 0.9 }, 8);
    f.beam([0.12, 0.88, 0.1], [0.135, 0.915, 0.1], 0.006, C.holzDunkel);
  });
}
/** Arbeitsjacke am Haken, davor ein Reflexstreifen, darüber der Helm */
function jacket(f: Geo, x: number, z: number, c: number, cap: number, tilt: number): void {
  const y = SOLE + 0.9, o = { sz: 0.6, stuff: 'stoff', rz: tilt } as const;
  f.cyl(0.09, 0.15, 0.6, x, y, z, c, o, 9);
  f.ball(0.1, x, y + 0.585, z, c, { sy: 0.5, sz: 0.65, stuff: 'stoff' }, 8);
  for (const s of [-1, 1]) {
    f.beam([x + s * 0.085, y + 0.56, z + 0.01], [x + s * 0.155, y + 0.16, z + 0.05], 0.042, c, { stuff: 'stoff' });
    f.cyl(0.05, 0.05, 0.04, x + s * 0.15, y + 0.16, z + 0.047, C.creme, {}, 7);
  }
  f.cyl(0.131, 0.137, 0.055, x, y + 0.17, z, C.creme, { sz: 0.6, rz: tilt }, 9);
  f.box(0.012, 0.4, 0.012, x, y + 0.14, z + 0.075, C.dunkel, { rx: -0.05 });
  f.ball(0.115, x, SOLE + 1.71, z, cap, { sy: 0.8 }, 10);
  f.cyl(0.135, 0.14, 0.014, x, SOLE + 1.7, z + 0.025, cap, {}, 11);
}
export const breakRoom: Draw = (f) => {
  const back = -Z + 0.17, { x: tx, z: tz, top } = TABLE;
  stove(f);
  f.stuff = 'holz';
  times(7, (i) => f.beam([-5.38, SOLE + 0.06 + (i > 3 ? 0.1 : 0), -0.12 + (i % 4) * 0.115 + (i > 3 ? 0.055 : 0)], [-5.02 + (i % 3) * 0.03, SOLE + 0.06 + (i > 3 ? 0.1 : 0), -0.1 + (i % 4) * 0.115 + (i > 3 ? 0.055 : 0)], 0.052, i % 2 ? C.holz : 0x8a5f38));
  // Nasse Stiefel vor dem Ofen, jeder in seiner Pfütze
  spill(f, -4.42, SOLE, -0.42, 0.17, 0x6a4526, 0.75);
  for (const [x, z, a] of [[-4.5, -0.42, 0.3], [-4.34, -0.36, -0.35]] as const) f.at(x, SOLE + 0.006, z, a, () => {
    f.stuff = 'lack';
    f.box(0.085, 0.02, 0.24, 0, 0, 0.03, 0x1d1d20);
    f.ball(0.05, 0, 0.055, 0.1, 0x4a3a2c, { sy: 0.8, sz: 1.2 }, 8);
    f.cyl(0.046, 0.05, 0.2, 0, 0.02, -0.03, 0x4a3a2c, {}, 9);
    f.cyl(0.054, 0.054, 0.035, 0, 0.21, -0.03, C.creme, { stuff: 'stoff' }, 9);
  });
  // Runder Teppich, aus Absperrband und alten Schals geflochten
  times(4, (i) => f.cyl(0.78 - i * 0.18, 0.78 - i * 0.18, 0.008, tx, SOLE + i * 0.004, tz, [WARE.band, C.creme, 0x3f6f96, C.senf][i]!, { stuff: 'stoff' }, 22));
  // Kartentisch: das Spiel liegt offen, ein Ass zu viel
  f.cyl(0.4, 0.4, 0.045, tx, top + 0.005, tz, C.holz, { stuff: 'holz' }, 22);
  f.cyl(0.36, 0.36, 0.005, tx, top + 0.049, tz, 0x3a6b50, { stuff: 'stoff' }, 22);
  f.cyl(0.05, 0.05, 0.62, tx, SOLE, tz, C.dunkel, { stuff: 'metall' }, 8);
  f.cyl(0.2, 0.24, 0.04, tx, SOLE + 0.012, tz, C.dunkel, { stuff: 'metall' }, 12);
  f.stuff = 'lack';
  times(9, (i) => {
    const a = i * 0.7, r = i < 3 ? 0.13 : 0.27;
    f.box(0.075, 0.006, 0.11, tx + Math.cos(a) * r, top + 0.053 + i * 0.003, tz + Math.sin(a) * r, i % 4 === 1 ? 0x3f78b8 : C.weiss, { ry: a });
    if (i % 4 !== 1) f.box(0.025, 0.004, 0.03, tx + Math.cos(a) * r, top + 0.057 + i * 0.003, tz + Math.sin(a) * r, i % 2 ? C.tor : C.dunkel, { ry: a });
  });
  // Eine Kerze steckt in der großen Mutter: Das Netz fällt gern aus, wenn einer gewinnt.
  f.cyl(0.05, 0.05, 0.045, tx + 0.02, top + 0.052, tz - 0.04, C.stahl, { stuff: 'metall' }, 6);
  kerze(f, tx + 0.02, top + 0.09, tz - 0.04, 0.12, { r: 0.022 });
  for (const [dx, dz, c] of [[-0.22, -0.2, WARE.band], [0.24, 0.18, 0x3f78b8]] as const) {
    f.cyl(0.05, 0.04, 0.09, tx + dx, top + 0.053, tz + dz, c, {}, 9);
    f.cyl(0.042, 0.042, 0.004, tx + dx, top + 0.141, tz + dz, 0x5a3018, {}, 9);
  }
  for (const [x, z] of [SEATS.sepp, SEATS.bruno]) {
    f.cyl(0.19, 0.18, 0.05, x, STOOL - 0.05, z, C.tor, { stuff: 'stoff' }, 14);
    f.cyl(0.1, 0.14, 0.25, x, SOLE + 0.01, z, C.holzDunkel, { stuff: 'holz' }, 9);
  }
  // Voltas Telefon an der Rückwand, darüber der Zettel „Ohmke“
  f.at(SEATS.phone[0] + 0.42, SOLE + 1.05, back + 0.02, 0, () => {
    f.box(0.26, 0.36, 0.1, 0, 0, 0.04, C.dunkel);
    f.cyl(0.08, 0.08, 0.03, 0, 0.12, 0.1, C.messing, { rx: Math.PI / 2, stuff: 'metall' }, 14);
    dot(f, 0.05, 0, 0.135, 0.12, C.weiss);
    for (const s of [-1, 1]) f.ball(0.035, s * 0.06, 0.4, 0.06, C.messing, { stuff: 'metall' }, 7);
    f.box(0.03, 0.26, 0.05, -0.17, 0.06, 0.06, C.dunkel);
    f.box(0.2, 0.15, 0.01, 0.32, 0.3, 0, C.senf, { rz: 0.08 });
    f.box(0.11, 0.05, 0.012, 0.32, 0.35, 0.004, C.dunkel, { rz: 0.08 });
  });
  kranz(f, 0.2, -4.2, 1.78, back + 0.05, { seed: 62, dicke: 0.08 });
  // Jacken, Helme und fünf Handschuhe zum Trocknen
  f.box(1.12, 0.06, 0.05, -2.28, SOLE + 1.6, back + 0.02, C.holzDunkel, { stuff: 'holz' });
  times(3, (i) => jacket(f, -2.66 + i * 0.38, back + 0.13, [C.warn, C.warn, 0x3f6f96][i]!, [C.senf, C.tor, C.senf][i]!, [0.03, -0.02, 0.05][i]!));
  f.beam([-5.42, SOLE + 1.78, -0.1], [-4.0, SOLE + 1.74, -1.95], 0.008, C.dunkel);
  times(5, (i) => f.at(-5.22 + i * 0.12, SOLE + 1.6, -0.36 - i * 0.156, 0.65, () => {
    const c = [WARE.band, WARE.papier, WARE.band, C.tanne, C.senf][i]!;
    f.ball(0.05, 0, 0.05, 0, c, { sy: 1.5, sz: 0.5, stuff: 'stoff' }, 7);
    f.ball(0.02, 0.05, 0.07, 0, c, { sy: 1.7, rz: -0.5, stuff: 'stoff' }, 5);
    f.cyl(0.036, 0.036, 0.05, 0, 0.115, 0, C.creme, { sz: 0.6, stuff: 'stoff' }, 7);
  }));
  // Christbaum aus einem Besen
  f.at(-2.0, SOLE, 1.35, 0, () => {
    f.cyl(0.13, 0.1, 0.16, 0, 0, 0, C.stahl, { stuff: 'metall' }, 12);
    f.beam([0, 0.1, 0], [0, 0.6, 0], 0.02, C.holz, { stuff: 'holz' });
    f.cone(0.2, 0.5, 0, 0.5, 0, C.holz, { stuff: 'stoff' }, 11);
    times(8, (i) => f.ball(0.03, Math.cos(i * 2.2) * (0.17 - i * 0.017), 0.55 + i * 0.05, Math.sin(i * 2.2) * (0.17 - i * 0.017), [WARE.band, C.birne, WARE.papier][i % 3]!, i % 3 === 1 ? { glow: 3, stuff: 'birne' } : {}, 6));
  });
  // Obere Türhälfte, nach innen aufgeschlagen
  f.box(0.05, 0.9, 0.81, DOOR[0] + 0.1, 1.09, Z - 0.545, C.eisen, { ry: 0.1 });
  shade(f, tx, 1.72, tz, LOW - 0.04, C.tor, 0.26);
};

/* -------------------------------------------- Der Schlitten auf den Böcken */
/** Bug nach +z, Unterkante der Kufen bei 0 */
const BORD: readonly (readonly [z: number, h: number])[] = Array.from({ length: 15 }, (_, i) => {
  const t = i / 14;
  return [-1.05 + t * 2, 0.32 + 0.4 * (1 - t) ** 2 + 0.57 * Math.max(0, t - 0.55) ** 1.6];
});
const BORDWAND = new THREE.ExtrudeGeometry(new THREE.Shape([[-1.05, 0], [0.95, 0], ...[...BORD].reverse()].map(([z, h]) => new THREE.Vector2(z, h))), { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025).rotateY(-Math.PI / 2);
export const sleigh: Draw = (g) => {
  const R = 0xb5261f, K = C.messing, brass = { stuff: 'metall' } as const;
  for (const s of [-1, 1]) {
    const x = s * 0.4;
    g.box(0.05, 0.05, 1.9, x, 0, -0.1, K, brass);
    // Kufe rollt sich vorn auf
    times(9, (i) => {
      const p = (k: number): [number, number, number] => { const a = -Math.PI / 2 + k * 0.5, r = 0.32 - k * 0.022; return [x, 0.345 + Math.sin(a) * r, 0.85 + Math.cos(a) * r]; };
      g.beam(p(i), p(i + 1), 0.03, K, brass);
    });
    for (const z of [-0.75, 0, 0.6]) g.beam([x, 0.04, z], [x * 0.85, 0.42, z], 0.025, K, brass);
    // Bordwand mit Schwung: hinten hoch, vorn aufgebogen
    g.add(BORDWAND, s * 0.44, 0.42, 0, 1, 1, 1, R);
    times(BORD.length - 1, (i) => g.beam([s * 0.44, 0.44 + BORD[i]![1], BORD[i]![0]], [s * 0.44, 0.44 + BORD[i + 1]![1], BORD[i + 1]![0]], 0.034, K, brass));
    g.ball(0.07, s * 0.44, 0.92, 0.95, K, brass, 12);
  }
  g.box(0.86, 0.06, 1.95, 0, 0.4, -0.05, R);
  g.box(0.86, 0.62, 0.06, 0, 0.42, 0.93, R, { rx: 0.18 });
  // Rahmen auf dem Bug, so sieht er gebaut aus und nicht ausgeschnitten
  for (const y of [0.45, 0.93]) g.box(0.8, 0.03, 0.02, 0, y, 0.965 + (y - 0.42) * 0.182, K, { rx: 0.18, stuff: 'metall' });
  g.box(0.86, 0.75, 0.06, 0, 0.42, -1.02, R, { rx: -0.1 });
  polster(g, 0.8, 0.22, 0.52, 0, 0.44, -0.6, 0x3f6a4d);
  polster(g, 0.8, 0.46, 0.15, 0, 0.6, -0.88, 0x3f6a4d);
  // Stern vorn auf dem Bug
  times(4, (i) => g.box(0.05, 0.34, 0.02, 0, 0.53, 1.0, K, { rz: (i * Math.PI) / 4, rx: 0.18, stuff: 'metall' }));
  // Glöckchenriemen, zum Nachziehen abgelegt
  times(7, (i) => g.ball(0.045, -0.36 + i * 0.12, 0.99 - Math.sin((i / 6) * Math.PI) * 0.12, 1.05, K, brass, 11));
};
/** Böcke rechts und links der Grube; tragen auch, wenn der Schlitten gerade fliegt. */
export const trestles: Draw = (f) => {
  f.stuff = 'holz';
  for (const z of [-0.75, 0.55]) for (const s of [-1, 1]) {
    const x = PIT.x + s * 0.4;
    f.at(x + s * 0.19, FLOOR, z, 0, () => {
      f.box(0.5, 0.09, 0.12, -s * 0.09, 0.66, 0, C.senf);
      for (const k of [-1, 1]) for (const q of [-1, 1]) f.beam([k * 0.1 + s * 0.02, 0, q * 0.17], [k * 0.05 + s * 0.02, 0.68, q * 0.03], 0.028, C.senf);
    });
  }
};
export const SLEIGH = { x: PIT.x, y: FLOOR + 0.75, z: -0.02 } as const;
