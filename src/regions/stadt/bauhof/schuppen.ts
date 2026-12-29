import { smooth } from '../../../core/math.ts';
import type { Lage } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import type { Model, Pose, V3 } from '../../model.ts';
import { C, DECK, WARE, chain, crate, dot, dry, fir, gable, mark, ring, sack, saddle, scatter, shade, still, times, type Draw } from './kit.ts';

/** Güterschuppen auf der Rampe, zu beiden Seiten offen. Ursprung auf dem Boden unter seiner Mitte, Schauseite +z. */
const W = 3.4, D = 1.2, EAVE = 3.25, RIDGE = 4.55;
/** Oberkante der Tore */
const TOP = 2.95;

function boards(g: Geo, x0: number, x1: number, y0: number, y1: number, z: number, side: 1 | -1): void {
  const n = Math.max(1, Math.round((x1 - x0) / 0.26)), w = (x1 - x0) / n;
  times(n, (i) => g.box(w - 0.02, y1 - y0, 0.03, x0 + (i + 0.5) * w, y0, z + side * 0.04, i % 3 === 1 ? C.brettDunkel : C.brett, { snow: 0 }));
}
/** Schiebetor aus Brettern mit Kreuz, hängt an der Schiene */
function door(g: Geo, x: number, w: number, z: number): void {
  const h = TOP - DECK - 0.02;
  g.box(w, h, 0.05, x, DECK + 0.02, z, C.tor, { snow: 0 });
  for (const y of [0.02, h - 0.145]) g.box(w - 0.02, 0.12, 0.03, x, DECK + y + 0.02, z + 0.035, C.creme, { snow: 0 });
  for (const s of [-1, 1]) g.box(0.1, h - 0.01, 0.03, x + s * (w / 2 - 0.055), DECK + 0.025, z + 0.035, C.creme, { snow: 0 });
  g.beam([x - w / 2 + 0.1, DECK + 0.18, z + 0.035], [x + w / 2 - 0.1, TOP - 0.18, z + 0.035], 0.045, C.creme, { snow: 0 });
  for (const s of [-1, 1]) g.cyl(0.07, 0.07, 0.03, x + s * w * 0.3, TOP + 0.02, z + 0.03, C.dunkel, { rx: Math.PI / 2, snow: 0 }, 10);
}

/** Drei Pakete mit Beinen. In Ruhe stehen sie unsichtbar hinter dem mittleren Tor. */
const GRÖSSEN = [1, 0.76, 0.56], B = 0.92, H = 1.05, BEIN = 0.34;
type Rennen = { readonly lage: Lage; readonly jetzt: number; readonly ruhig: boolean };
/** Wie weit ein Paket seit dem Tipp `mal` vom Tor weg ist. Erst lugt eines um die Ecke, dann rennt es hin und her, dann alle drei. */
function weg(mal: number, t: number, i: number): number {
  const s = t - i * 0.42;
  if (mal % 3 === 1) return i ? 0 : 0.95 * (smooth(0, 0.35, s) - smooth(2.2, 2.7, s));
  if (mal % 3 === 2 && i) return 0;
  return 2.35 * (smooth(0, 0.7, s) - 2 * smooth(1, 2.3, s) + smooth(2.6, 3.3, s));
}
function rennt({ lage: { tipps }, jetzt, ruhig }: Rennen): Record<string, Pose> {
  const out: Record<string, Pose> = {}, q = tipps.at(-1), vor = tipps.at(-2);
  GRÖSSEN.forEach((k, i) => {
    // Kommt der nächste Tipp mitten im Rennen, läuft es von dort weiter.
    const wo = (z: number): number => { if (!q) return 0; const t = z - q.zeit, neu = weg(q.nr, t, i); return vor && t < 0.35 ? weg(vor.nr, z - vor.zeit, i) * (1 - smooth(0, 0.35, t)) + neu * smooth(0, 0.35, t) : neu; };
    const x = wo(jetzt), tempo = (wo(jetzt + 0.05) - x) / 0.05, show = Math.abs(x) > 0.02, lauf = Math.min(1, Math.abs(tempo)), takt = jetzt * 17 + i;
    out[`paket${i}`] = { show, x: x * (ruhig ? 0.6 : 1), y: ruhig ? 0 : Math.abs(Math.sin(takt)) * 0.12 * lauf, rz: ruhig ? 0 : -Math.max(-0.14, Math.min(0.14, tempo * 0.03)), sx: k, sy: k, sz: k };
    for (const s of [-1, 1]) out[`bein${s}${i}`] = { rz: s * Math.sin(takt) * 0.75 * lauf * (ruhig ? 0.4 : 1) };
  });
  return out;
}

export const shed: Model<Rennen> = {
  ...still,
  name: 'Güterschuppen',
  area: { x0: -3.75, x1: 3.9, z0: -1.72, z1: 1.85, top: 5.1 },
  base: (g) => {
    // Rückwand mit Tor zum Gleis, Giebelwände, Stürze
    for (const s of [-1, 1]) {
      g.box(W - 1.03, EAVE - DECK - 0.01, 0.08, s * (0.95 + (W - 1.03) / 2), DECK, -D + 0.04, C.brett, { snow: 0 });
      g.box(0.08, EAVE - DECK, D * 2, s * (W - 0.04), DECK, 0, C.brett, { snow: 0 });
      g.at(s * (W - 0.04), EAVE, 0, Math.PI / 2, () => gable(g, D - 0.02, RIDGE - EAVE - 0.35, 0, 0, 0, 0.08, C.brettDunkel, { snow: 0 }));
    }
    g.box(1.9, EAVE - TOP, 0.08, 0, TOP, -D + 0.04, C.brett, { snow: 0 });
    g.box(W * 2 - 0.1, EAVE - TOP - 0.01, 0.1, 0, TOP, D - 0.05, C.brettDunkel, { snow: 0 });
    for (const x of [-W + 0.1, -0.45, 0.45, W - 0.1]) g.box(0.16, EAVE - DECK - 0.025, 0.16, x, DECK, D - 0.05, C.creme, { snow: 0 });
    g.box(0.8, TOP - DECK, 0.06, 0, DECK, D - 0.08, C.brett, { snow: 0 });
    saddle(g, 'x', -W - 0.3, W + 0.3, 0, D + 0.42, EAVE - 0.12, RIDGE);
    // Offene Tore, zur Seite geschoben
    door(g, 0, 0.97, D + 0.08);
    g.box(W * 2 - 0.2, 0.05, 0.05, 0, TOP + 0.06, D + 0.1, C.dunkel, { snow: 0.4 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) {
      g.at(s * W, 0, 0, (s * Math.PI) / 2, () => {
        boards(g, -D + 0.04, D - 0.04, DECK, EAVE - 0.02, -0.02, 1);
        // Rundes Giebelfenster und ein Haken voller Seile
        dot(g, 0.24, 0, EAVE + 0.3, 0.05, C.creme, { snow: 0 });
        dot(g, 0.18, 0, EAVE + 0.3, 0.06, C.birne, { snow: 0, glow: 1.4 });
        g.box(0.03, 0.36, 0.02, 0, EAVE + 0.12, 0.065, C.creme, { snow: 0 });
        g.box(0.36, 0.03, 0.02, 0, EAVE + 0.285, 0.065, C.creme, { snow: 0 });
        times(3, (i) => ring(g, 0.15 - i * 0.012, 0.02, 0.62, 2.35 - i * 0.03, 0.07 + i * 0.035, 0xc9a65c, { snow: 0 }));
      });
      // Kopfbänder unter dem Dach
      for (const x of [-W + 0.1, -0.45, 0.45, W - 0.1]) g.beam([x, EAVE - 0.55, D + 0.02], [x, EAVE - 0.05, D + 0.36], 0.045, C.creme, { snow: 0 });
      boards(g, s > 0 ? 0.97 : -W, s > 0 ? W : -0.97, DECK, EAVE - 0.02, -D, -1);
    }
    times(22, (i) => g.cone(0.028, -(0.12 + scatter(i) * 0.24), -3.5 + i * 0.333, EAVE - 0.13, D + 0.43, 0xd8eef6, { snow: 0 }, 5));
    // Rückwand und Streben des Schilds auf der Traufe
    g.box(2.38, 0.44, 0.05, 0, EAVE + 0.14, D + 0.43, C.holzDunkel, { rx: -0.12 });
    for (const s of [-1, 1]) g.beam([s * 0.9, EAVE + 0.5, D + 0.38], [s * 0.9, EAVE + 0.42, D + 0.02], 0.025, C.dunkel);
    // Sackkarre am Ostgiebel
    g.at(W + 0.17, DECK, 0.55, Math.PI / 2, () => dry((f) => {
      for (const s of [-1, 1]) {
        f.beam([s * 0.15, 0.1, 0.12], [s * 0.13, 1.15, -0.06], 0.022, C.tor);
        ring(f, 0.11, 0.035, s * 0.22, 0.12, 0.08, C.gummi, { ry: Math.PI / 2 });
      }
      times(4, (i) => f.box(0.28, 0.03, 0.02, 0, 0.3 + i * 0.22, 0.085 - i * 0.037, C.tor));
      f.box(0.36, 0.02, 0.2, 0, 0.02, 0.2, C.stahl);
    })(g));
    // Girlande, die Schleifen sind aus Absperrband
    fir(g, [-W, EAVE - 0.16, D + 0.5], [0, EAVE - 0.16, D + 0.5], 16, 0.22);
    fir(g, [0, EAVE - 0.16, D + 0.5], [W, EAVE - 0.16, D + 0.5], 16, 0.22);
    chain(g, [-W, EAVE - 0.2, D + 0.54], [0, EAVE - 0.2, D + 0.54], 12, 0.22);
    chain(g, [0, EAVE - 0.2, D + 0.54], [W, EAVE - 0.2, D + 0.54], 12, 0.22);
    for (const x of [-W, 0, W]) for (const s of [-1, 1]) {
      times(3, (i) => g.box(0.085, 0.12, 0.02, x + s * (0.06 + i * 0.075), EAVE - 0.2 + i * 0.02, D + 0.62 + (i % 2) * 0.004, i % 2 ? C.weiss : WARE.band, { rz: s * 0.25, snow: 0 }));
      times(3, (i) => g.box(0.08, 0.1, 0.02, x + s * (0.05 + i * 0.025), EAVE - 0.31 - i * 0.095, D + 0.61 + (i % 2) * 0.004, i % 2 ? WARE.band : C.weiss, { rz: s * 0.25, snow: 0 }));
    }
  },
  parts: GRÖSSEN.flatMap((_, i) => [
    { name: `paket${i}`, at: [0, DECK + 0.02 + BEIN * GRÖSSEN[i]!, 0.88] as V3, draw: dry((g) => {
      g.box(B, H, 0.34, 0, 0, 0, [0x2f9fc4, 0xd8392f, 0xf2c230][i]!, { glow: 0.25 });
      g.box(0.13, H + 0.01, 0.35, 0.32, 0, 0, [C.weiss, 0xf2c230, 0xd8392f][i]!, { glow: 0.25 });
      for (const s of [-1, 1]) {
        dot(g, 0.17, s * 0.19 - 0.12, 0.7, 0.178, C.weiss, { glow: 0.35 });
        dot(g, 0.08, s * 0.19 - 0.1, 0.69, 0.184, C.dunkel);
      }
      mark(g, 0.24, 0.05, -0.12, 0.38, 0.178, C.dunkel);
    }) },
    ...[-1, 1].map((s) => ({ name: `bein${s}${i}`, parent: `paket${i}`, at: [s * 0.2, 0.02, 0] as V3, draw: dry((g) => {
      g.box(0.1, BEIN, 0.1, 0, -BEIN, 0, 0x35506b);
      g.box(0.13, 0.08, 0.24, 0, -BEIN, 0.05, C.tor);
    }) })),
  ]),
  pose: rennt,
  lamps: [{ x: 0, y: 3, z: 2.4, r: 5, color: C.warm, power: 0.45 }],
  signs: [{ text: 'Güterschuppen', w: 2.3, h: 0.36, o: { bg: '#8a2c22', fg: '#f3e6c4' }, at: [0, EAVE + 0.36, D + 0.47], ry: 0, rx: -0.12 }],
};

/** Lichte Maße und Lichter des Lagers: zwei offene Tore zur Straße, eines zum Gleis */
export const store: InteriorPlan = {
  box: { x0: -W + 0.1, x1: W - 0.1, y0: DECK + 0.02, y1: EAVE - 0.06, z0: -D + 0.1, z1: D - 0.1 },
  lights: [
    ...[-1.88, 1.88].map((x) => ({ kind: 'fenster', at: [x, (DECK + TOP) / 2, D - 0.1], size: [2.7, TOP - DECK], ry: Math.PI }) as const),
    { kind: 'fenster', at: [0, (DECK + TOP) / 2, -D + 0.1], size: [1.9, TOP - DECK] },
    ...[-1.65, 1.65].map((x) => ({ kind: 'lampe', at: [x, 2.56, 0.35], power: 0.9 }) as const),
  ],
};
/** Was im Schuppen lagert. Teilt den Ursprung mit ihm. */
export const goods: Draw = (f) => {
  f.stuff = 'holz';
  times(9, (i) => f.box(W * 2 - 0.2, 0.02, 0.235, 0, DECK, -0.98 + i * 0.245, [0xb07f4c, 0xa87646, 0xb98853][(i * 2) % 3]!));
  for (const s of [-1, 1]) {
    f.box(W - 1, TOP - DECK, 0.02, s * (0.97 + (W - 1) / 2), DECK, -D + 0.1, 0xd9a864, { stuff: 'latten' });
    f.box(0.02, EAVE - DECK - 0.05, D * 2 - 0.24, s * (W - 0.09), DECK, 0, 0xc9985a, { stuff: 'latten' });
  }
  f.box(W * 2 - 0.18, 0.03, D * 2 - 0.2, 0, EAVE - 0.06, 0, 0x9a6a3e, { stuff: 'bretter' });
  // Fächer mit Bildern: Tanne (Markt), Laden, Fragezeichen
  const z = -0.72;
  for (const x of [-3.2, -2.1, -1.02, 1.02, 2.1, 3.2]) f.box(0.06, 1.75, 0.62, x, DECK, z, C.holz);
  for (const s of [-1, 1]) for (const y of [0.78, 1.72]) f.box(2.24, 0.05, 0.61, s * 2.1, DECK + y, z, C.holz);
  const y1 = DECK + 0.02, y2 = DECK + 0.83;
  // Holz und Papierrollen
  times(9, (i) => f.box(0.95, 0.07, 0.13, -2.65, y1 + Math.floor(i / 3) * 0.085, -0.92 + (i % 3) * 0.17, i % 2 ? WARE.holz : 0xdca535));
  f.stuff = 'lack';
  times(5, (i) => f.cyl(0.13, 0.13, 0.52, -2.95 + (i % 3) * 0.29 + (i > 2 ? 0.145 : 0), y2 + 0.13 - 0.26 + (i > 2 ? 0.24 : 0), -0.7, i % 2 ? WARE.papier : 0x5b93c8, { rx: Math.PI / 2 }, 12));
  // Mehl und Bandrollen
  f.stuff = 'stoff';
  times(5, (i) => sack(f, -1.85 + (i % 2) * 0.5, y1 + Math.floor(i / 2) * 0.17, -0.68, WARE.mehl, 0.1 * (i - 2), 0.86));
  times(4, (i) => {
    const x = -1.9 + i * 0.235;
    f.cyl(0.09, 0.09, 0.15, x, y2 + 0.03, -0.62, WARE.band, {}, 10);
    for (const y of [0, 0.18]) f.cyl(0.115, 0.115, 0.03, x, y2 + y, -0.62, C.creme, {}, 10);
  });
  // Glas in Stroh, Salz
  f.stuff = 'holz';
  crate(f, 0.8, 0.44, 0.5, 1.56, y1, -0.7, 0, WARE.glas);
  f.stuff = 'stoff';
  times(5, (i) => sack(f, 2.4 + (i % 2) * 0.46, y1 + Math.floor(i / 2) * 0.16, -0.68, WARE.salz, 0.12 * (2 - i), 0.82));
  f.stuff = 'lack';
  // Oben rechts liegt, was keiner zuordnen kann: ein Schirm, ein Riesenknopf, ein Paket mit Beinen
  f.cyl(0.24, 0.24, 0.05, 1.45, y2 + 0.23, -0.6, 0x4f8f8a, { rx: 1.25 }, 18);
  for (const [a, b] of [[-0.06, 0.04], [0.06, 0.04], [-0.06, -0.06], [0.06, -0.06]] as const) dot(f, 0.026, 1.45 + a, y2 + 0.27 + b, -0.545, C.dunkel, { rx: -0.32 });
  f.box(0.42, 0.34, 0.36, 2.55, y2 + 0.18, -0.68, 0xc79a62);
  for (const s of [-1, 1]) {
    f.box(0.05, 0.18, 0.06, 2.55 + s * 0.1, y2, -0.6, 0x35506b);
    f.box(0.08, 0.05, 0.14, 2.55 + s * 0.1, y2, -0.555, C.tor);
  }
  f.beam([2.95, y2, -0.55], [3.06, y2 + 0.72, -0.75], 0.03, C.tanne);
  // Kleine Bildtafeln an der Mittelkante: Tanne für den Markt, Brief für die Läden, Fragezeichen für den Rest
  const icon = (x: number, c: number, draw: () => void) => f.at(x, DECK + 0.76, -0.385, 0, () => {
    f.box(0.42, 0.34, 0.03, 0, -0.17, -0.015, c);
    draw();
  }, 0.66);
  icon(-2.65, C.tanne, () => times(3, (i) => f.cone(0.11 - i * 0.025, 0.12, 0, -0.13 + i * 0.075, 0.01, C.weiss, { sz: 0.4 }, 6)));
  icon(-1.56, WARE.papier, () => {
    mark(f, 0.26, 0.18, 0, 0, 0.006, C.weiss);
    for (const q of [-1, 1]) f.box(0.15, 0.014, 0.01, q * 0.062, 0.02, 0.01, WARE.papier, { rz: q * 0.55 });
  });
  for (const x of [1.56, 2.65]) icon(x, C.senf, () => {
    times(7, (i) => {
      const w = Math.PI * 0.95 - i * 0.55;
      dot(f, 0.028, Math.cos(w) * 0.066, 0.05 + Math.sin(w) * 0.066, 0.006, C.dunkel);
    });
    f.box(0.04, 0.07, 0.01, 0, -0.075, 0.005, C.dunkel);
    dot(f, 0.026, 0, -0.115, 0.006, C.dunkel);
  });
  // Dezimalwaage mit einem einzigen Zapfen darauf, dahinter der Durchblick zum Gleis
  f.stuff = 'metall';
  f.box(0.6, 0.08, 0.46, 0.92, DECK + 0.02, 0.42, C.eisen);
  f.box(0.07, 0.75, 0.07, 0.68, DECK + 0.1, 0.3, C.eisen);
  f.box(0.42, 0.05, 0.05, 0.84, DECK + 0.84, 0.3, C.messing);
  f.ball(0.07, 0.98, DECK + 0.16, 0.44, 0x7a4a2c, { sy: 1.5 }, 7);
  f.stuff = 'holz';
  crate(f, 0.6, 0.4, 0.46, -2.75, DECK, 0.5, 0.1);
  crate(f, 0.5, 0.36, 0.42, 2.8, DECK, 0.55, -0.15, WARE.band);
  for (const x of [-1.65, 1.65]) shade(f, x, 2.62, 0.35, EAVE - 0.06, C.eisen, 0.22);
  f.box(W * 2 - 0.1, 0.1, 0.1, 0, EAVE - 0.065, 0.35, C.holzDunkel);
};
