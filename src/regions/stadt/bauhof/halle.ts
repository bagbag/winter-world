import type { Geo } from '../../../view/geo.ts';
import type { Model } from '../../model.ts';
import { C, WARE, beacon, bricks, chain, crate, dot, dry, fir, gable, inside, lit, mark, saddle, shade, still, times, tyre, type Draw } from './kit.ts';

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
      g.box(0.05, HEAD - 0.12, 0.74, -s * o, 0.1, 0.42, r ? C.torDunkel : C.tor, { snow: 0, ry: s * r });
    }
    for (const y of [0.2, 1.1, HEAD - 0.3]) g.box(0.03, 0.1, 0.7, s * 0.035, y, 0.42, C.creme, { snow: 0 });
    // Beidseitig: von innen sieht man die Streben
    for (const y of [0.2, 1.1, HEAD - 0.3]) g.box(0.03, 0.1, 0.7, -s * 0.105, y, 0.42, C.creme, { snow: 0, ry: s * 0.1 });
    g.box(0.07, 0.035, 0.78, -s * 0.02, HEAD - 0.01, 0.42, C.dunkel, { snow: 0.5 });
  });
}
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
      g.box(x === MID ? 0.44 : 0.38, 0.34, 0.4, x, 0, Z - 0.17, C.sockel, { snow: 0.2 });
    }
    g.box(HALF * 2, EAVE - HEAD, 0.26, MID, HEAD, Z - 0.13, C.ziegel, o);
    g.box(HALF * 2 + 0.04, 0.12, 0.32, MID, HEAD - 0.02, Z - 0.13, C.stein, { snow: 0.3 });
    for (const s of [-1, 1]) gable(g, HALF, RIDGE - EAVE, MID, EAVE, s * (Z - 0.13), 0.24, C.ziegel, o);
    saddle(g, 'z', -Z - 0.2, Z + 0.24, MID, HALF + 0.24, EAVE - 0.11, RIDGE, 0.13);
    // Boden mit ausgesparter Grube, davor eine flache Auffahrt
    const f = 0xb8a78f, x0 = WM + 0.16, x1 = W1 - 0.16;
    dry((d) => {
      d.box(PIT.x - PIT.w - x0, FLOOR, Z * 2 - 0.2, (x0 + PIT.x - PIT.w) / 2, 0, 0, f);
      d.box(x1 - PIT.x - PIT.w, FLOOR, Z * 2 - 0.2, (x1 + PIT.x + PIT.w) / 2, 0, 0, f);
      d.box(PIT.w * 2, FLOOR, PIT.z0 + Z - 0.1, PIT.x, 0, (PIT.z0 - Z + 0.1) / 2, f);
      d.box(PIT.w * 2, FLOOR, Z - PIT.z1 - 0.1, PIT.x, 0, (PIT.z1 + Z - 0.1) / 2, f);
    })(g);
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
      f.box(0.05, 0.9, dw * 0.9, DOOR[0] + 0.1, 1.09, Z - 0.14 - dw * 0.45, C.eisen, { ry: 0.1 });
      for (const x of DOOR) f.box(0.09, 2.02, 0.2, x, 0, Z - 0.05, C.creme);
      f.box(dw + 0.18, 0.1, 0.2, dm, 1.98, Z - 0.05, C.creme);
      // Schwelle und Fußabstreifer aus einem alten Besen
      f.box(dw, SOLE, 0.3, dm, 0, Z - 0.02, C.stein);
      f.box(0.72, 0.03, 0.28, dm, 0, Z + 0.26, 0x8a6a3a);
      // Kranz aus einer Radmutter und Handschuhen: an der Tür hängt der kleine Reifen
      tyre(f, 0.17, 0.055, dm, 0.62, Z + 0.03);
      times(9, (i) => f.ball(0.05, dm + Math.cos(i * 0.698) * 0.17, 0.62 + Math.sin(i * 0.698) * 0.17, Z + 0.075, i % 3 ? C.tanne : WARE.band, {}, 6));
      // Fensterrahmen und Bank mit Kannen
      const pw = PANE[1] - PANE[0], pm = (PANE[0] + PANE[1]) / 2;
      for (const x of [PANE[0], pm, PANE[1]]) f.box(0.08, 1.36, 0.16, x, 0.77, Z - 0.06, C.creme);
      f.box(pw + 0.08, 0.08, 0.16, pm, 2.08, Z - 0.06, C.creme);
      f.box(pw, 0.045, 0.1, pm, 1.72, Z - 0.06, C.creme);
      f.box(pw + 0.2, 0.06, 0.34, pm, 0.74, Z + 0.02, C.stein);
      for (const [x, c] of [[-3.45, WARE.band], [-2.3, 0x3f78b8]] as const) {
        f.cyl(0.085, 0.1, 0.16, x, 0.8, Z + 0.05, c, {}, 12);
        f.ball(0.05, x, 0.97, Z + 0.05, c, { sy: 0.7 }, 8);
        f.beam([x + 0.08, 0.86, Z + 0.05], [x + 0.18, 0.96, Z + 0.05], 0.018, c);
        f.torus(0.05, 0.012, x - 0.12, 0.88, Z + 0.05, c);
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
    { x: 0.2, y: 2.4, z: 0.4, r: 3.6, color: C.warm, power: 0.85 }, { x: 3.7, y: 2.4, z: 0.2, r: 3.6, color: C.warm, power: 0.85 },
    { x: -3.9, y: 2.2, z: 2.9, r: 3.8, color: C.warm, power: 0.7 }, { x: -3.4, y: 2, z: 0.2, r: 3.2, color: 0xffa95a, power: 0.95 }, { x: 0.2, y: 2.4, z: 3.1, r: 4.6, color: C.warm, power: 0.6 }, { x: 4, y: 2.4, z: 3.1, r: 4.6, color: C.warm, power: 0.6 },
  ],
  signs: [{ text: 'Bauhof & Winterdienst', w: 4.6, h: 0.42, o: { bg: '#d08a2c', fg: '#1f1a14' }, at: [MID, 2.97, Z + 0.066], ry: 0 }],
  smokes: [[-4.9, 4.85, -0.75]],
};

/* ------------------------------------------------------------ Werkstatt */
const tool = (f: Geo, x: number, y: number, i: number): void => {
  // Umriss auf der Wand, davor das Werkzeug. Jedes fünfte fehlt, sein Umriss bleibt.
  const gone = i % 5 === 3, put = (w: number, h: number, dx: number, dy: number, c: number) => {
    mark(f, w + 0.05, h + 0.05, x + dx, y + dy, 0.006, C.weiss);
    mark(f, w, h, x + dx, y + dy, 0.012, 0x35544c);
    if (!gone) f.box(w, h, 0.03, x + dx, y + dy - h / 2, 0.03, c);
  };
  if (i % 4 === 0) { put(0.05, 0.36, 0, -0.04, C.holz); put(0.19, 0.09, 0, 0.17, C.dunkel); }
  else if (i % 4 === 1) { put(0.05, 0.38, 0, 0, C.stahl); put(0.13, 0.08, 0, 0.19, C.stahl); }
  else if (i % 4 === 2) { put(0.34, 0.11, 0.02, 0.05, C.stahl); put(0.11, 0.15, -0.17, 0.05, C.tor); }
  else { put(0.04, 0.26, -0.04, 0, C.senf); put(0.04, 0.32, 0.05, 0, C.tor); }
};
/** Schraubstock, Werkbank, Werkzeugwand, Grube, Flockes Ersatzteile. Teilt den Ursprung mit der Halle. */
export const workshop: Draw = inside((f) => {
  const back = -Z + 0.17, x0 = WM + 0.17, x1 = W1 - 0.17;
  // Gestrichene Wände: unten Grün, oben Creme
  f.box(x1 - x0, 1.1, 0.02, MID, FLOOR, back, 0x5f8a78);
  f.box(x1 - x0, EAVE - FLOOR - 1.1, 0.02, MID, FLOOR + 1.1, back, 0xf0dcae);
  for (const [x, s] of [[x0, 1], [x1, -1]] as const) {
    f.box(0.02, 1.1, Z * 2 - 0.5, x + s * 0.005, FLOOR, 0, 0x5f8a78);
    f.box(0.02, EAVE - FLOOR - 1.1, Z * 2 - 0.5, x + s * 0.005, FLOOR + 1.1, 0, 0xf0dcae);
  }
  // Bodenplatten
  times(5, (i) => f.box(x1 - PIT.x - PIT.w - 0.1, 0.004, 0.02, (x1 + PIT.x + PIT.w) / 2, FLOOR, -1.6 + i * 0.8, 0x9a8a74));
  /* Grube mit Stufen, Warnkante und Handlampe */
  for (const s of [-1, 1]) {
    f.box(0.02, FLOOR, PIT.z1 - PIT.z0, PIT.x + s * (PIT.w - 0.01), 0.02, (PIT.z0 + PIT.z1) / 2, 0x7a8a86);
    times(14, (i) => f.box(0.1, 0.035, (PIT.z1 - PIT.z0) / 14, PIT.x + s * (PIT.w + 0.05), FLOOR, PIT.z0 + ((i + 0.5) * (PIT.z1 - PIT.z0)) / 14, i % 2 ? C.senf : C.dunkel));
  }
  f.box(PIT.w * 2 - 0.04, 0.02, PIT.z1 - PIT.z0 - 0.02, PIT.x, 0.02, (PIT.z0 + PIT.z1) / 2, 0x5a544c);
  times(2, (i) => f.box(PIT.w * 1.84, 0.1 * (2 - i), 0.18, PIT.x, 0.02, PIT.z0 + 0.1 + i * 0.18, C.sockel));
  f.ball(0.05, PIT.x + 0.33, 0.24, 1.2, C.birne, { glow: 4 }, 7);
  /* Werkbank vor der Werkzeugwand */
  const bench = -Z + 0.52;
  f.box(2.9, 0.09, 0.62, 3.75, FLOOR + 0.72, bench, C.holz);
  for (const x of [2.45, 3.75, 5.05]) f.box(0.12, 0.72, 0.5, x, FLOOR, bench, C.holzDunkel);
  f.box(2.6, 0.04, 0.5, 3.75, FLOOR + 0.2, bench, C.holzDunkel);
  times(4, (i) => crate(f, 0.42, 0.26, 0.38, 2.78 + i * 0.6, FLOOR + 0.24, bench, 0, i % 2 ? C.stahl : undefined));
  f.at(3.75, FLOOR + 1.36, back + 0.01, 0, () => {
    f.box(3, 1.02, 0.02, 0, -0.42, 0, 0x4b7568);
    f.at(0, 0, 0.012, 0, () => times(10, (i) => tool(f, -1.25 + (i % 5) * 0.62, i < 5 ? 0.3 : -0.14, i)));
  });
  // Auf der Bank: Schraubstock mit eingespanntem Stern, Teekessel auf dem Kocher, halbfertige Rentiernase
  f.box(0.2, 0.12, 0.3, 2.65, FLOOR + 0.81, bench + 0.1, 0x3f6f96);
  for (const s of [-1, 1]) f.box(0.24, 0.13, 0.06, 2.65, FLOOR + 0.92, bench + 0.1 + s * 0.06, 0x3f6f96);
  times(4, (i) => f.box(0.055, 0.34, 0.03, 2.65, FLOOR + 1.0, bench + 0.1, C.messing, { rz: (i * Math.PI) / 4 }));
  f.cyl(0.14, 0.16, 0.06, 3.7, FLOOR + 0.81, bench, C.dunkel, {}, 12);
  f.torus(0.09, 0.02, 3.7, FLOOR + 0.88, bench, 0xff7a2a, { rx: Math.PI / 2, glow: -1.6 });
  f.cyl(0.1, 0.15, 0.17, 3.7, FLOOR + 0.9, bench, C.tor, {}, 14);
  f.ball(0.06, 3.7, FLOOR + 1.09, bench, C.tor, { sy: 0.6 }, 8);
  f.beam([3.82, FLOOR + 0.98, bench], [3.95, FLOOR + 1.1, bench + 0.02], 0.022, C.tor);
  f.torus(0.11, 0.014, 3.7, FLOOR + 1.12, bench, C.dunkel);
  beacon(f, 4.35, FLOOR + 0.81, bench + 0.08, 1.1, -0.9);
  times(3, (i) => f.cyl(0.05, 0.05, 0.11, 4.62 + i * 0.13, FLOOR + 0.81, bench - 0.05, [WARE.band, C.senf, C.tanne][i]!, {}, 8));
  /* Flockes Ecke: Winterketten, Ersatzschild, Reifen, Fass */
  f.at(x1 - 0.03, 0, 0.35, -Math.PI / 2, () => {
    f.box(1.7, 0.07, 0.05, 0, FLOOR + 1.86, 0.02, C.holzDunkel);
    times(4, (i) => {
      const x = -0.6 + i * 0.4;
      f.cyl(0.02, 0.02, 0.12, x, FLOOR + 1.83, 0.08, C.dunkel, { rx: Math.PI / 2 }, 6);
      if (i === 3) return; // eine Kette ist im Einsatz
      times(9, (k) => f.box(k % 2 ? 0.05 : 0.022, 0.13, k % 2 ? 0.022 : 0.05, x + Math.sin((k / 9) * Math.PI * 2) * 0.12, FLOOR + 1.555 + Math.cos((k / 9) * Math.PI * 2) * 0.23, 0.07, C.stahl, { rz: -(k / 9) * Math.PI * 2 - Math.PI / 2 }));
    });
    // Ersatzschild lehnt an der Wand
    times(5, (i) => f.box(1.8, 0.15, 0.05, 0.05, FLOOR + 0.02 + i * 0.14, 0.44 - Math.sin(i * 0.72) * 0.1 - i * 0.05, i % 2 ? C.weiss : WARE.band, { rx: -0.25 }));
  });
  for (const [x, y] of [[2.55, 0], [2.5, 0.2], [2.57, 0.4]] as const) {
    tyre(f, 0.24, 0.1, x, FLOOR + 0.11 + y, 0.95, { rx: Math.PI / 2 });
    f.cyl(0.15, 0.15, 0.07, x, FLOOR + 0.075 + y, 0.95, C.stahl, {}, 10);
  }
  f.cyl(0.24, 0.24, 0.66, 1.62 - 0.12, FLOOR, -1.6, 0x3f6f96, {}, 14);
  for (const y of [0.18, 0.42]) f.cyl(0.255, 0.255, 0.035, 1.5, FLOOR + y, -1.6, 0x35607f, {}, 14);
  // Auftragstafel: Bilder statt Text, der Schlitten ist rot umrandet
  f.at(0.2, FLOOR + 1.5, back + 0.012, 0, () => {
    f.box(1.7, 0.86, 0.03, 0, -0.36, 0, C.holzDunkel);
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
  for (const z of [-1.1, 0.7]) {
    f.box(x1 - x0, 0.12, 0.12, MID, EAVE - 0.1, z, C.holzDunkel);
    f.box(0.12, RIDGE - EAVE - 0.15, 0.12, MID, EAVE, z, C.holzDunkel);
  }
  for (const [x, z] of [[-0.75, 0.7], [1.3, 0.7], [3.0, 0.7], [4.5, 0.7]] as const) shade(f, x, 2.55, z, EAVE - 0.08, C.eisen, 0.22);
});

/* ----------------------------------------------------------- Pausenraum */
/** Plätze im Haus: Kartentisch und Telefon */
export const SEATS = { sepp: [-3.42, 0.55, Math.PI / 2], bruno: [-2.2, 0.55, -Math.PI / 2], phone: [-3.6, -1.35, 0.35] } as const;
export const breakRoom: Draw = inside((f) => {
  const x0 = W0 + 0.15, x1 = WM - 0.01, back = -Z + 0.15;
  f.box(x1 - x0, SOLE, Z * 2 - 0.3, (x0 + x1) / 2, 0, 0, 0xa8743f);
  times(9, (i) => f.box(0.012, 0.004, Z * 2 - 0.3, x0 + 0.4 + i * 0.4, SOLE, 0, C.holzDunkel));
  f.box(x1 - x0, 0.95, 0.03, (x0 + x1) / 2, SOLE, back, 0x9c4a34);
  f.box(x1 - x0, LOW - SOLE - 0.95, 0.03, (x0 + x1) / 2, SOLE + 0.95, back, 0xf3dcaa);
  f.box(x1 - x0 - 0.06, 0.05, 0.05, (x0 + x1) / 2, SOLE + 0.95, back + 0.02, C.creme);
  for (const [x, s] of [[x0, 1], [x1, -1]] as const) f.box(0.02, LOW - SOLE, Z * 2 - 0.3, x + s * 0.01, SOLE, 0, 0xf0d49c);
  // Kanonenofen, das Feuer braucht kein Netz
  f.cyl(0.24, 0.27, 0.62, -4.9, SOLE + 0.1, -0.75, C.dunkel, {}, 14);
  f.cyl(0.29, 0.29, 0.05, -4.9, SOLE + 0.72, -0.75, 0x3a3d40, {}, 14);
  f.cyl(0.08, 0.08, 2.1, -4.9, SOLE + 0.77, -0.75, C.dunkel, {}, 10);
  f.box(0.2, 0.17, 0.04, -4.9, SOLE + 0.3, -0.49, 0xff8a3c, { glow: -2.6 });
  times(4, (i) => f.beam([-5.35, SOLE + 0.08 + (i % 2) * 0.12, -0.5 + i * 0.06], [-5.05, SOLE + 0.08 + (i % 2) * 0.12, -0.42 + i * 0.05], 0.05, i % 2 ? C.holz : C.holzDunkel));
  // Kartentisch: das Spiel liegt offen, ein Ass zu viel
  const tx = -2.81, tz = 0.55, top = SOLE + 0.62;
  f.cyl(0.4, 0.4, 0.05, tx, top, tz, C.holz, {}, 18);
  f.cyl(0.05, 0.05, 0.62, tx, SOLE, tz, C.dunkel, {}, 8);
  f.cyl(0.2, 0.24, 0.04, tx, SOLE, tz, C.dunkel, {}, 12);
  times(9, (i) => {
    const a = i * 0.7, r = i < 3 ? 0.06 : 0.27;
    f.box(0.075, 0.006, 0.11, tx + Math.cos(a) * r, top + 0.052 + i * 0.003, tz + Math.sin(a) * r, i % 4 === 1 ? 0x3f78b8 : C.weiss, { ry: a });
    if (i % 4 !== 1) f.box(0.025, 0.004, 0.03, tx + Math.cos(a) * r, top + 0.056 + i * 0.003, tz + Math.sin(a) * r, i % 2 ? C.tor : C.dunkel, { ry: a });
  });
  for (const [dx, dz, c] of [[-0.22, -0.2, WARE.band], [0.24, 0.18, 0x3f78b8]] as const) f.cyl(0.05, 0.04, 0.09, tx + dx, top + 0.05, tz + dz, c, {}, 9);
  for (const [x, z] of [SEATS.sepp, SEATS.bruno]) {
    f.cyl(0.19, 0.17, 0.05, x, SOLE + 0.25, z, C.tor, {}, 12);
    f.cyl(0.1, 0.14, 0.25, x, SOLE, z, C.holzDunkel, {}, 8);
  }
  // Voltas Telefon an der Rückwand, darüber der Zettel „Ohmke“
  f.at(SEATS.phone[0] + 0.42, SOLE + 1.05, back + 0.03, 0, () => {
    f.box(0.26, 0.36, 0.1, 0, 0, 0.04, C.dunkel);
    f.cyl(0.08, 0.08, 0.03, 0, 0.12, 0.1, C.messing, { rx: Math.PI / 2 }, 14);
    dot(f, 0.05, 0, 0.135, 0.12, C.weiss);
    for (const s of [-1, 1]) f.ball(0.035, s * 0.06, 0.4, 0.06, C.messing, {}, 7);
    f.box(0.03, 0.26, 0.05, -0.17, 0.06, 0.06, C.dunkel);
    f.box(0.2, 0.15, 0.01, 0.32, 0.3, 0, C.senf, { rz: 0.08 });
    f.box(0.11, 0.05, 0.012, 0.32, 0.35, 0.004, C.dunkel, { rz: 0.08 });
  });
  // Mäntel, Helme und fünf Handschuhe zum Trocknen
  f.box(1.0, 0.06, 0.05, -2.25, SOLE + 1.6, back + 0.04, C.holzDunkel);
  times(3, (i) => {
    const x = -2.6 + i * 0.35;
    f.cyl(0.07, 0.16, 0.66, x, SOLE + 0.93, back + 0.14, [C.warn, C.warn, 0x3f6f96][i]!, { sz: 0.6 }, 9);
    f.box(0.29, 0.05, 0.22, x, SOLE + 1.1, back + 0.14, C.creme);
    f.ball(0.12, x, SOLE + 1.72, back + 0.12, [C.senf, C.tor, C.senf][i]!, { sy: 0.7 }, 9);
  });
  f.beam([-5.4, SOLE + 1.75, -0.3], [-4.4, SOLE + 1.72, -1.2], 0.008, C.dunkel);
  times(5, (i) => f.box(0.1, 0.17, 0.04, -5.3 + i * 0.21, SOLE + 1.56, -0.39 - i * 0.19, [WARE.band, WARE.papier, WARE.band, C.tanne, C.senf][i]!, { ry: 0.7 }));
  // Christbaum aus einem Besen
  f.at(-2.0, SOLE, 1.35, 0, () => {
    f.cyl(0.13, 0.1, 0.16, 0, 0, 0, C.stahl, {}, 10);
    f.beam([0, 0.1, 0], [0, 0.6, 0], 0.02, C.holz);
    f.cone(0.2, 0.5, 0, 0.5, 0, C.holz, {}, 9);
    times(8, (i) => f.ball(0.03, Math.cos(i * 2.2) * (0.17 - i * 0.017), 0.55 + i * 0.05, Math.sin(i * 2.2) * (0.17 - i * 0.017), [WARE.band, C.birne, WARE.papier][i % 3]!, i % 3 === 1 ? { glow: 3 } : {}, 6));
  });
  shade(f, tx, 1.72, tz, LOW + 0.3, C.tor, 0.26);
});

/* -------------------------------------------- Der Schlitten auf den Böcken */
/** Bug nach +z, Unterkante der Kufen bei 0 */
export const sleigh: Draw = dry((g) => {
  const R = 0xb5261f, K = C.messing;
  for (const s of [-1, 1]) {
    const x = s * 0.4;
    g.box(0.05, 0.05, 1.9, x, 0, -0.1, K);
    // Kufe rollt sich vorn auf
    times(9, (i) => {
      const p = (k: number): [number, number, number] => { const a = -Math.PI / 2 + k * 0.5, r = 0.32 - k * 0.022; return [x, 0.345 + Math.sin(a) * r, 0.85 + Math.cos(a) * r]; };
      g.beam(p(i), p(i + 1), 0.03, K);
    });
    for (const z of [-0.75, 0, 0.6]) g.beam([x, 0.04, z], [x * 0.85, 0.42, z], 0.025, K);
    // Bordwand mit Schwung: hinten hoch, vorn aufgebogen
    times(9, (i) => {
      const t = i / 8, h = 0.32 + 0.4 * (1 - t) ** 2 + 0.26 * Math.max(0, t - 0.6) ** 1.2 * 2.2;
      g.box(0.05, h, 0.24, s * 0.44, 0.42, -0.95 + t * 1.8, R);
      g.box(0.07, 0.04, 0.25, s * 0.44, 0.42 + h, -0.95 + t * 1.8, K);
    });
    g.ball(0.07, s * 0.44, 0.92, 0.95, K, {}, 8);
  }
  g.box(0.86, 0.06, 1.95, 0, 0.4, -0.05, R);
  g.box(0.86, 0.62, 0.06, 0, 0.42, 0.93, R, { rx: 0.18 });
  g.box(0.86, 0.75, 0.06, 0, 0.42, -1.02, R, { rx: -0.1 });
  g.box(0.78, 0.2, 0.5, 0, 0.44, -0.6, 0x3f6a4d);
  g.box(0.78, 0.44, 0.12, 0, 0.6, -0.88, 0x3f6a4d);
  // Stern vorn auf dem Bug
  times(4, (i) => g.box(0.05, 0.34, 0.02, 0, 0.55, 0.99, K, { rz: (i * Math.PI) / 4, rx: 0.18 }));
  // Glöckchenriemen, zum Nachziehen abgelegt
  times(7, (i) => g.ball(0.045, -0.36 + i * 0.12, 0.99 - Math.sin((i / 6) * Math.PI) * 0.12, 1.02, K, {}, 7));
});
/** Böcke rechts und links der Grube; tragen auch, wenn der Schlitten gerade fliegt. */
export const trestles: Draw = inside((f) => {
  for (const z of [-0.75, 0.55]) for (const s of [-1, 1]) {
    const x = PIT.x + s * 0.4;
    f.at(x + s * 0.19, FLOOR, z, 0, () => {
      f.box(0.5, 0.09, 0.12, -s * 0.09, 0.66, 0, C.senf);
      for (const k of [-1, 1]) for (const q of [-1, 1]) f.beam([k * 0.1 + s * 0.02, 0, q * 0.17], [k * 0.05 + s * 0.02, 0.68, q * 0.03], 0.028, C.senf);
    });
  }
});
export const SLEIGH = { x: PIT.x, y: FLOOR + 0.75, z: -0.02 } as const;
