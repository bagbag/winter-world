import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Pose } from '../../model.ts';
import { DRY, F, WARE, bauble, dab, flake, flow, lathe, tube, turned, zone, type GlassModel, type P2, type V3 } from './kit.ts';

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

/** Perle steht am Drehpunkt der Pfeife. Nach −z zeigt sie in den Ofen, nach +x bläst sie. */
export const PIVOT: V3 = [-2.7, 1.2, 2.55];
const TIP = 2.3, OVEN: V3 = [-2.7, 0, -1.55], BLOWN = 0.6;
const FORM: V3 = [PIVOT[0] + TIP + BLOWN - 0.03, FLOOR, PIVOT[2]];
const DISH: V3 = [3.25, 1.0, 1.75], BENCH: V3 = [2.6, FLOOR, -0.95], CRADLE: V3 = [BENCH[0] - 0.62, 1.42, BENCH[2] + 0.02];

/* Vorplatz */
const TISCH: V3 = [-4.2, 0.12, 5.2], LINSE: V3 = [-6.6, 0, 4.7], KISTE: V3 = [6.35, 0, 4.75];

/* Regal: von unten nach oben, Breite folgt dem Gewölbe */
const ROWS = [[1.0, 6], [1.86, 6], [2.72, 5], [3.55, 5], [4.35, 3]] as const;
const SHELF: readonly V3[] = ROWS.flatMap(([y, n]) => Array.from({ length: n }, (_, i): V3 => [-0.35 + i * 0.68, y + 0.36, -3.5]));
export const REGAL = SHELF.length;
const TINT = [F.gruen, F.rot, F.gold, F.silber, F.blau, F.gruen, F.violett];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Eine Kugel vom Posten bis zum kalten Glas. */
export function blasgang(p: number): { turn: number; r: number; heat: number; long: number; drop: number } {
  const puff = step(0.26, 0.64, p), atem = p > 0.26 && p < 0.64 ? 0.018 * Math.sin((p - 0.26) * Math.PI * 2 / 0.076) : 0;
  return {
    turn: (1 - step(0.13, 0.25, p)) * (Math.PI / 2),
    r: mix(0.06, 0.15, step(0, 0.1, p)) + (BLOWN - 0.15) * puff + atem,
    heat: 1 - 0.45 * step(0.2, 0.64, p) - 0.55 * step(0.64, 0.9, p),
    long: 0.45 * (1 - puff),
    drop: step(0.92, 0.98, p),
  };
}

export const blaeserei: GlassModel<BlaesereiState> = {
  name: 'Glasbläserei Perle',
  area: { x0: -7.6, x1: 7.7, z0: -5.1, z1: 7.9, top: 11.3 },
  base: (g) => {
    // Topf: Wand, Boden, Wulst, Lippe, Innenseite
    shell(g, [[outer(BACK), BACK], [outer(LIP), LIP]], F.ton);
    shell(g, [[0, BACK], [outer(BACK), BACK]], F.ton);
    const R = outer(FRONT) + 0.32;
    shell(g, [[outer(LIP) - 0.05, LIP], [R - 0.08, LIP]], F.tonHell);
    shell(g, [[R - 0.08, LIP], [R, LIP + 0.1], [R, FRONT - 0.12], [R - 0.1, FRONT]], F.tonHell);
    shell(g, [[R - 0.1, FRONT], [inner(FRONT), FRONT]], F.tonHell, { glow: -0.05 });
    // Innen ist es nie ganz dunkel, der Ofen brennt immer.
    shell(g, [[inner(FRONT), FRONT], [inner(BACK), BACK + 0.35]], F.tonInnen, { snow: 0, glow: -0.1 });
    shell(g, [[inner(BACK), BACK + 0.35], [0, BACK + 0.35]], F.tonInnen, { snow: 0, glow: -0.16 });
    // Unter der Mitte schließt die Rückwand gerade ab.
    g.box(8.24, 1.6, 0.2, 0, -0.1, BACK + 0.105, F.ton);
    g.box(7.3, 1.4, 0.13, 0, 0.1, BACK + 0.28, F.tonInnen, { snow: 0, glow: -0.16 });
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
    // Ofen: Bienenkorb aus Ziegeln, Rauchrohr bis durchs Dach
    const [ox, , oz] = OVEN;
    turned(g, [[1.72, FLOOR], [1.76, 1.15], [1.62, 1.95], [1.2, 2.65], [0.62, 3.05], [0.5, 3.2]], ox, 0, oz, F.ziegel, { snow: 0, glow: -0.03 }, 20);
    g.cyl(0.36, 0.42, 2.6, ox, 3.1, oz, F.eisen, DRY, 12);
    const top = CY + Math.sqrt(outer(oz) ** 2 - ox * ox);
    g.cyl(0.62, 0.72, 2.3, ox, top - 0.75, oz, F.ziegel, { snow: 0.3 }, 12);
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
  detail: (g) => {
    const rng = makeRng(6200), [ox, , oz] = OVEN;
    // Aufhängung der Randkugeln, Haken in der Tonwand
    [-4.35, -3.5, -2.55, -1.5, 1.5, 2.6, 3.5, 4.35].forEach((x, i) => {
      const r = [0.27, 0.2, 0.3, 0.22][(i * 3) % 4]!, l = [0.62, 0.95, 0.5, 0.8][(i * 3) % 4]!, y = vault(x, 3.35);
      g.beam([x, y + 0.05, 3.35], [x, y - l + r * 1.3, 3.35], 0.012, F.kreme, DRY);
      g.ball(0.045, x, y - 0.03, 3.35, F.messing, DRY, 6);
    });
    // Bodenplatten
    for (let i = 0; i < 12; i++) for (let k = 0; k < 8; k++) {
      const x = -4.85 + i * 0.88 + (k % 2) * 0.22, z = -3.6 + k * 0.92;
      if (Math.abs(x) > inner(z) - 0.62) continue;
      g.box(0.82, 0.03, 0.86, x, FLOOR - 0.005 + rng() * 0.01, z, [0xa86a4a, 0x9a5c40, 0xb67854][Math.floor(rng() * 3)]!, DRY);
    }
    // Scherbenpflaster: Ton mit ein paar bunten Splittern
    const laid: [number, number][] = [];
    for (let i = 0; i < 260; i++) {
      const a = (rng() - 0.5) * 2.9, r = 2.2 + rng() * 3.2, x = Math.sin(a) * r, z = 2.1 + Math.cos(a) * r;
      if (z < 3.98 || laid.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.66)) continue;
      laid.push([x, z]);
      g.cyl(0.2 + rng() * 0.13, 0.24 + rng() * 0.13, 0.05, x, 0.095 + rng() * 0.012, z, rng() < 0.16 ? TINT[Math.floor(rng() * 7)]! : [F.ton, F.tonHell, 0x9a5238, F.fuge][Math.floor(rng() * 4)]!, { ry: rng() * 6, snow: 0.3 }, 5);
    }
    // Ofen: Fugen, Bänder, Glutloch, Aschentür
    for (const [y, r] of [[0.62, 1.755], [1.0, 1.77], [1.42, 1.73], [1.84, 1.655], [2.28, 1.45]] as const) g.cyl(r, r + 0.008, 0.035, ox, y, oz, F.fuge, DRY, 20);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 13; i++) {
      const a = ((i + (k % 2) / 2) / 13) * Math.PI * 2, r = [1.74, 1.755, 1.745, 1.68][k]!;
      if (Math.cos(a) > 0.86) continue;
      g.box(0.03, 0.37, 0.03, ox + Math.sin(a) * r, [0.24, 0.65, 1.03, 1.45][k]!, oz + Math.cos(a) * r, F.fuge, { ry: a, rx: k === 3 ? -0.18 : 0, snow: 0 });
    }
    const mz = oz + 1.72, my = PIVOT[1];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.box(0.3, 0.26, 0.42, ox + Math.cos(a) * 0.68, my + Math.sin(a) * 0.68 - 0.13, mz + 0.02, i % 2 ? F.ziegel : 0xc2714a, { rz: a, snow: 0 });
    }
    g.cyl(0.57, 0.57, 0.14, ox, my - 0.07, mz + 0.1, 0xff6a1c, { rx: Math.PI / 2, snow: 0, glow: -2.1 }, 18);
    g.cyl(0.36, 0.36, 0.14, ox - 0.03, my - 0.12, mz + 0.115, 0xffb045, { rx: Math.PI / 2, snow: 0, glow: -2.8 }, 14);
    g.box(0.74, 0.36, 0.12, ox, 0.24, mz + 0.06, F.eisen, DRY);
    for (let i = 0; i < 4; i++) g.box(0.1, 0.2, 0.03, ox - 0.24 + i * 0.16, 0.32, mz + 0.125, 0xff5a1a, { snow: 0, glow: -1.8 });
    // Offene Ofentür am Scharnier, Thermometer
    g.cyl(0.6, 0.6, 0.07, ox - 1.28, my - 0.035, mz + 0.36, F.eisen, { rx: Math.PI / 2, ry: -0.75, snow: 0 }, 16);
    g.beam([ox - 1.45, my - 0.1, mz + 0.3], [ox - 1.02, my - 0.1, mz + 0.72], 0.03, F.messing, DRY);
    g.box(0.16, 0.7, 0.04, ox + 1.12, 1.5, oz + 1.18, F.kreme, { ry: 0.75, snow: 0 });
    g.box(0.05, 0.5, 0.05, ox + 1.14, 1.58, oz + 1.2, WARE.band, { ry: 0.75, snow: 0, glow: -0.4 });
    // Manschetten am Rohr und am Schornstein
    for (const y of [3.4, 4.3]) g.cyl(0.45, 0.45, 0.12, ox, y, oz, F.messing, DRY, 12);
    // Pfeifenständer mit Reservepfeifen und nassem Eimer
    g.at(-4.55, FLOOR, 1.35, 0.35, () => {
      g.box(1.1, 0.12, 0.5, 0, 0, 0, F.holzDunkel, DRY);
      for (const s of [-0.5, 0.5]) g.box(0.1, 1.5, 0.1, s, 0.1, 0, F.holzDunkel, DRY);
      for (const y of [0.7, 1.4]) g.box(1.1, 0.09, 0.14, 0, y, 0, F.holz, DRY);
      for (let i = 0; i < 4; i++) {
        const x = -0.33 + i * 0.22;
        g.beam([x, 0.12, 0.22], [x, 2.05 - (i % 2) * 0.2, 0.04], 0.026, F.stahl, DRY);
        g.beam([x, 1.62 - (i % 2) * 0.2, 0.077], [x, 2.07 - (i % 2) * 0.2, 0.04], 0.04, F.holzHell, DRY);
        g.ball(0.055, x, 0.14, 0.22, [0xff7a2a, F.gruen, F.gruen, F.silber][i]!, { snow: 0, glow: i ? 0 : -1.2 }, 7);
      }
    });
    turned(g, [[0.24, 0], [0.32, 0.45], [0.29, 0.45], [0.28, 0.36], [0, 0.36]], -3.95, FLOOR, 3.05, F.stahl, DRY, 12);
    // Gabel für die Pfeife, Holzform mit Mulde, Marmorplatte zum Rollen
    g.box(0.5, 0.1, 0.4, -1.15, FLOOR, PIVOT[2], F.eisen, DRY);
    g.beam([-1.15, FLOOR, PIVOT[2]], [-1.15, 1.0, PIVOT[2]], 0.04, F.eisen, DRY);
    for (const s of [-1, 1]) g.beam([-1.15, 0.98, PIVOT[2]], [-1.15, 1.22, PIVOT[2] + s * 0.14], 0.035, F.messing, DRY);
    turned(g, [[0.62, 0], [0.66, 0.36], [0.56, 0.4], [0.42, 0.24], [0, 0.16]], FORM[0], FORM[1], FORM[2], F.holz, DRY, 18);
    for (const y of [0.08, 0.26]) turned(g, [[0.655, y], [0.665, y + 0.05]], FORM[0], FORM[1], FORM[2], F.messing, DRY, 18);
    g.box(1.15, 0.6, 0.6, -0.55, FLOOR, 0.35, F.eisen, DRY);
    g.box(1.3, 0.1, 0.72, -0.55, FLOOR + 0.6, 0.35, 0xd9d4cc, DRY);
    g.beam([-0.9, 0.93, 0.3], [-0.35, 0.93, 0.5], 0.025, F.stahl, DRY);
    g.beam([-0.9, 0.93, 0.44], [-0.35, 0.93, 0.36], 0.025, F.stahl, DRY);
    g.ball(0.035, -0.62, 0.94, 0.4, F.messing, DRY, 6);

    // Perles Kakao, neben tausend Grad der einzige lauwarme Gegenstand
    g.cyl(0.1, 0.085, 0.17, -0.1, 0.9, 0.15, F.blau, DRY, 10);
    g.cyl(0.085, 0.085, 0.015, -0.1, 1.065, 0.15, 0x5b3320, DRY, 10);

    // Regal
    for (const [y, n] of ROWS) {
      const w = n * 0.68 + 0.12;
      g.box(w, 0.07, 0.62, -0.69 + w / 2, y - 0.03, -3.55, F.holz, DRY);
      g.box(w, 0.1, 0.04, -0.69 + w / 2, y - 0.02, -3.22, F.holzHell, DRY);
      for (let i = 0; i < n; i++) g.torus(0.15, 0.03, -0.35 + i * 0.68, y + 0.07, -3.5, F.kork, { rx: Math.PI / 2, snow: 0 });
    }
    for (const x of [-0.69, 1.35, 2.62]) g.box(0.09, x > 2 ? 3.4 : 4.4, 0.5, x, FLOOR, -3.62, F.holzDunkel, DRY);
    // Kühlofen unterm Regal: Glas mag es langsam
    g.box(1.5, 0.68, 0.62, 0.25, FLOOR, -3.42, F.eisen, DRY);
    for (let i = 0; i < 2; i++) {
      g.box(0.6, 0.44, 0.05, -0.08 + i * 0.68, FLOOR + 0.12, -3.1, 0x4a5058, DRY);
      g.box(0.36, 0.1, 0.05, -0.08 + i * 0.68, FLOOR + 0.34, -3.07, 0xff7a34, { snow: 0, glow: -0.9 });
      g.ball(0.04, 0.12 + i * 0.68, FLOOR + 0.22, -3.05, F.messing, DRY, 6);
    }
    // Leiter ans Regal
    for (const s of [-0.2, 0.2]) g.beam([3.35 + s, FLOOR, -2.55], [3.05 + s, 3.7, -3.3], 0.035, F.holzHell, DRY);
    for (let i = 1; i < 9; i++) g.beam([3.12 - i * 0.032, FLOOR + i * 0.4, -2.55 - i * 0.086], [3.58 - i * 0.032, FLOOR + i * 0.4, -2.55 - i * 0.086], 0.025, F.holz, DRY);

    // Versilbern: Wanne, Flaschen, Wiege, Trockenbrett
    g.at(BENCH[0], FLOOR, BENCH[2], 0, () => {
      g.box(2.5, 0.1, 0.95, 0, 0.66, 0, F.holz, DRY);
      for (const x of [-1.1, 1.1]) for (const z of [-0.36, 0.36]) g.box(0.12, 0.66, 0.12, x, 0, z, F.holzDunkel, DRY);
      g.box(2.2, 0.06, 0.8, 0, 0.2, 0, F.holzDunkel, DRY);
      for (const s of [-1, 1]) {
        g.box(0.08, 0.75, 0.1, -0.62 + s * 0.56, 0.74, 0.02, F.messing, DRY);
        g.box(0.3, 0.05, 0.3, -0.62 + s * 0.56, 0.75, 0.02, F.messing, DRY);
      }
      turned(g, [[0.4, 0], [0.47, 0.2], [0.42, 0.2], [0.38, 0.12], [0, 0.12]], 0.42, 0.76, 0.02, F.kreme, DRY, 16);
      g.cyl(0.39, 0.39, 0.02, 0.42, 0.89, 0.02, 0xf2f6f8, { snow: 0, glow: -0.12 }, 16);
      [[1.0, 0.2, F.blau], [1.05, -0.2, 0x6b3f22], [0.85, -0.3, F.gruen]].forEach(([x, z, c]) => {
        turned(g, [[0.11, 0], [0.12, 0.26], [0.045, 0.36], [0.045, 0.46]], x!, 0.76, z!, c!, DRY, 10);
        g.cyl(0.05, 0.04, 0.07, x!, 1.21, z!, F.kork, DRY, 7);
        g.box(0.14, 0.12, 0.01, x!, 0.85, z! + 0.12, F.kreme, DRY);
      });
      // Handtuch
      g.box(0.4, 0.42, 0.03, 0.55, 0.3, 0.49, F.kreme, DRY);
      g.box(0.41, 0.05, 0.05, 0.55, 0.36, 0.49, WARE.band, DRY);
      for (let i = 0; i < 4; i++) g.cyl(0.018, 0.018, 0.22, -0.8 + i * 0.5, 0.24, -0.1, F.stahl, DRY, 5);
    });

    // Malertisch: Farbtöpfe, Pinselglas, Lampe, Musterkarte
    g.at(DISH[0], FLOOR, DISH[2], 0, () => {
      g.cyl(0.95, 0.95, 0.09, 0, 0.6, 0, F.holzHell, DRY, 20);
      g.cyl(0.12, 0.16, 0.6, 0, 0, 0, F.holzDunkel, DRY, 9);
      g.cyl(0.5, 0.55, 0.07, 0, 0, 0, F.holzDunkel, DRY, 14);
      [F.rot, WARE.holz, WARE.papier, F.kreme, WARE.salz].forEach((c, i) => {
        const a = 2.5 + i * 0.52, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
        g.cyl(0.09, 0.08, 0.15, x, 0.69, z, F.stahl, DRY, 10);
        g.cyl(0.08, 0.08, 0.02, x, 0.835, z, c, DRY, 10);
        g.box(0.03, 0.09, 0.02, x + 0.04, 0.74, z + 0.085, c, DRY);
      });
      g.cyl(0.11, 0.09, 0.2, 0.66, 0.69, 0.25, F.kreme, DRY, 10);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3, t: V3 = [0.66 + Math.cos(a) * 0.12, 1.12 + (i % 2) * 0.07, 0.25 + Math.sin(a) * 0.12];
        g.beam([0.66 + Math.cos(a) * 0.04, 0.72, 0.25 + Math.sin(a) * 0.04], t, 0.013, F.holz, DRY);
        g.ball(0.028, t[0], t[1] + 0.02, t[2], TINT[i]!, { snow: 0, sy: 1.7 }, 6);
      }
      tube(g, [[0.3, 0.69, -0.7], [0.32, 1.5, -0.75], [0.2, 1.95, -0.5], [0.05, 2.0, -0.2]], 0.025, F.messing, DRY, 12, 6);
      turned(g, [[0.24, -0.16], [0.1, 0.02], [0.04, 0.06]], 0.03, 1.98, -0.14, F.gruen, DRY, 12);
      g.ball(0.085, 0.03, 1.82, -0.14, 0xffd9a0, { snow: 0, glow: 2.4 }, 8);
      // Hocker mit Kissen
      g.cyl(0.26, 0.22, 0.42, 0.25, 0, 1.12, F.holz, DRY, 10);
      g.cyl(0.3, 0.3, 0.1, 0.25, 0.42, 1.12, WARE.band, DRY, 12);
    });
    // Die Hundertste: Vitrine für das beste Stück, Kissen und Sockel
    g.at(1.75, FLOOR, 3.05, 0, () => {
      g.box(0.5, 0.66, 0.5, 0, 0, 0, F.holzDunkel, DRY);
      g.box(0.6, 0.07, 0.6, 0, 0.66, 0, F.messing, DRY);
      g.ball(0.26, 0, 0.77, 0, WARE.band, { snow: 0, sy: 0.35 }, 12);
      flake(g, 0.2, 0, 1.17, 0, 0xffffff, { snow: 0, glow: -0.35 });
    });

    // Draußen links: „2. Wahl“ und die Linse für den Leuchtturm
    g.at(...TISCH, 0.35, () => {
      g.box(1.7, 0.09, 0.7, 0, 0.62, 0, F.holzHell, { snow: 0.15 });
      for (const x of [-0.7, 0.7]) for (const s of [-1, 1]) g.beam([x, 0, s * 0.3], [x, 0.64, -s * 0.2], 0.045, F.holzDunkel, DRY);
      for (const x of [-0.55, 0, 0.55]) g.torus(0.12, 0.028, x, 0.73, 0, F.kork, { rx: Math.PI / 2, snow: 0 });
    });
    g.at(...LINSE, 0.5, () => {
      g.box(1.0, 0.3, 0.6, 0, 0, 0, F.holz, { snow: 0.2 });
      for (const s of [-1, 1]) g.beam([s * 0.42, 0.3, 0], [s * 0.72, 1.12, 0], 0.05, F.messing, DRY);
      g.torus(0.72, 0.07, 0, 1.08, 0, F.messing, { snow: 0.4 });
      g.box(0.44, 0.3, 0.02, 0.25, 0.02, 0.32, F.kreme, { snow: 0, rz: -0.06 });
      g.box(0.05, 0.16, 0.03, 0.12, 0.09, 0.325, WARE.band, DRY);
      g.box(0.13, 0.05, 0.03, 0.12, 0.24, 0.325, WARE.band, DRY);
      for (let i = 0; i < 2; i++) g.box(0.17, 0.025, 0.03, 0.32, 0.14 + i * 0.07, 0.325, F.dunkel, DRY);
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
  },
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
        g.beam([0.3, 0, 0], [TIP, 0, 0], 0.032, F.stahl, DRY);
        g.beam([0.5, 0, 0], [1.1, 0, 0], 0.052, F.holzHell, DRY);
        g.beam([0.27, 0, 0], [0.36, 0, 0], 0.045, F.messing, DRY);
        g.box(0.12, 0.02, 0.112, 0.8, -0.01, 0, WARE.band, DRY);
      },
    },
    { name: 'kugel', at: [PIVOT[0], PIVOT[1], PIVOT[2]], draw: (g) => void g.ball(1, 0, 0, 0, 0xc4ead6, DRY, 28) },
    { name: 'flocke', at: [PIVOT[0], PIVOT[1], PIVOT[2]], draw: (g) => flake(g, 0.55, 0, 0, 0, 0xffffff, { snow: 0, glow: -0.35 }) },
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
        g.torus(0.16, 0.035, 0, 0.08, 0, F.kork, { rx: Math.PI / 2, snow: 0 });
        for (let i = 0; i < 6; i++) g.box(0.03, 0.03, 0.08, Math.sin(i * 1.047) * 0.35, 0.05, Math.cos(i * 1.047) * 0.35, F.eisen, { ry: i * 1.047, snow: 0 });
      },
    },
    { name: 'rohling', at: [DISH[0], 1.4, DISH[2]], draw: (g) => bauble(g, 0.42, 0, 0, 0, F.rot, DRY, 22) },
  ],
  skins: { kugel: 'heiss', wiege: 'glas', rohling: 'glas' },
  heat: (s) => (s.gang === null ? 0 : blasgang(s.gang).heat),
  pose: ({ time, gang, nummer }) => {
    const still: Pose = { show: false }, dreh = { ry: time * 0.7 };
    const rest = { wiege: { rx: time * 1.1 }, teller: dreh, rohling: dreh };
    if (gang === null) return { ...rest, pfeife: {}, kugel: still, flocke: still };
    const b = blasgang(gang), l = TIP + b.r * (1 + b.long) * 0.96;
    const on = gang < 0.985, dx = Math.cos(b.turn) * l, dz = -Math.sin(b.turn) * l, y = -b.drop * (PIVOT[1] - FLOOR - BLOWN - 0.17);
    const at = { x: dx, y, z: dz };
    return {
      ...rest,
      // Die Pfeife dreht sich, solange das Glas weich ist.
      pfeife: { ry: b.turn, rx: b.turn === 0 ? Math.sin(time * 2.4) * 0.9 * (1 - b.drop) : 0 },
      kugel: { ...at, ry: b.turn, sx: b.r * (1 + b.long), sy: b.r, sz: b.r, show: on },
      flocke: { ...at, sx: b.r, sy: b.r, sz: b.r, show: on && nummer % 100 === 0 && b.heat < 0.12 },
    };
  },
  stacks: [
    { name: 'regal', skin: 'glas', near: true, size: REGAL, count: (s) => s.regal, each: (g, i) => bauble(g, 0.23 + ((i * 7) % 5) * 0.018, SHELF[i]![0], SHELF[i]![1] + ((i * 7) % 5) * 0.018 - 0.04, SHELF[i]![2], TINT[(i * 3 + Math.floor(i / 6)) % TINT.length]!, DRY, 14) },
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
    { x: OVEN[0], y: 1.2, z: OVEN[2] + 3.4, r: 5.6, color: 0xff9450, power: 0.72 },
    { x: 1.6, y: 2, z: -1.4, r: 5.6, color: 0xffd2a0, power: 0.9 },
    { x: DISH[0], y: 2, z: DISH[2], r: 3.4, color: 0xffdcb0, power: 0.45 },
    { x: 0, y: 1.5, z: 5.4, r: 6, color: 0xffa868, power: 0.6 },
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
      g.torus(0.03, 0.009, x - Math.sin(rz) * 0.05, y + 0.1, 0, F.gold, DRY);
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
