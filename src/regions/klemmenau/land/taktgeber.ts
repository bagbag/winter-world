import { clamp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { griff } from '../../../sim/griffe.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, Pose } from '../../model.ts';
import { EIGEN, katze } from '../dienst.ts';
import { BEIN, BREIT, HOCH, TAKTGEBER } from './lage.ts';
import { C, DRY, bare, disc, lit, slab, solder, still, turn, wire, type P2 } from '../umspannwerk/kit.ts';

/*
 * Der Taktgeber: ein Schwingquarz, der auf seinen zwei Drähten steht. Er gibt der Platine den Takt, mit dem Schwanz.
 * Seine Augen wandern mit. Ohne Strom schläft er ein. Kommt die echte Katze, hält er still und schaut zu ihr hinüber.
 */
const AUGE = [1.42, 4.15] as const, NASE = 3.1, UHR = [0, 1.42] as const, ZIFFERBLATT = 1.12, BLICK = 0.4;
const FELL = 0xc3cbd3, GELB = 0xe9f27c, ROSA = 0xf09a94;
/** Rechteck mit runden Ecken, Mitte unten im Ursprung */
const becher = (w: number, h: number, r: number): P2[] => ([[1, r], [1, h - r], [-1, h - r], [-1, r]] as const).flatMap(([s, y], e) => Array.from({ length: 6 }, (_, i): P2 => { const a = ((e - 1 + i / 5) * Math.PI) / 2; return [s * (w / 2 - r) + Math.cos(a) * r, y + Math.sin(a) * r]; }));
/** Die Spitze zeigt nach außen. Gespiegelt läuft der Umriss rückwärts, sonst läge die Fläche innen. */
const ohr = (k: number, s: number): P2[] => { const p: P2[] = [[-0.95 * k, 0], [0.95 * k, 0], [0.25 * k, 1.75 * k]]; return s > 0 ? p : p.map(([x, y]): P2 => [-x, y]).reverse(); };

const körper = (g: Geo): void => {
  slab(g, 'taktfuß', becher(BREIT + 0.7, 0.5, 0.2), 2.7, 0, 0, -1.35, C.zinnDunkel, { snow: 0.5 });
  slab(g, 'taktbecher', becher(BREIT, HOCH, 1.7), 2.1, 0, 0.3, -1.05, FELL, { snow: 0.7, glow: 0.22 });
  // Gesicht: Augen, Nase, Schnurrhaare aus Kupferdraht
  for (const s of [-1, 1]) {
    disc(g, 1.02, s * AUGE[0], AUGE[1], 1.06, C.tinte, {}, 24);
    disc(g, 0.9, s * AUGE[0], AUGE[1], 1.075, GELB, still(0.85), 24);
    for (const k of [-1, 0, 1]) wire(g, [[s * 0.75, NASE - 0.12 + k * 0.12, 1.1], [s * 2.3, NASE + k * 0.32, 1.5], [s * 4.3, NASE - 0.35 + k * 0.75, 1.35]], 0.07, C.kupfer, 7, 5);
    wire(g, [[0, NASE - 0.2, 1.12], [s * 0.12, NASE - 0.5, 1.12], [s * 0.42, NASE - 0.58, 1.12], [s * 0.68, NASE - 0.36, 1.12]], 0.06, C.tinte, 7, 5);
  }
  slab(g, 'taktnase', [[-0.32, 0.2], [0, -0.2], [0.32, 0.2]], 0.14, 0, NASE, 1.05, ROSA, DRY);
  // Bauch: eine richtige Uhr
  turn(g, [[ZIFFERBLATT + 0.16, 0], [ZIFFERBLATT + 0.16, 0.1], [ZIFFERBLATT, 0.1]], 24, UHR[0], UHR[1], 1.04, C.kupfer, { ...DRY, rx: Math.PI / 2 });
  disc(g, ZIFFERBLATT, UHR[0], UHR[1], 1.08, C.skala, lit(0.8), 24);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = ZIFFERBLATT * 0.84; g.box(i % 3 ? 0.07 : 0.12, i % 3 ? 0.14 : 0.24, 0.02, UHR[0] + Math.sin(a) * r, UHR[1] + Math.cos(a) * r - (i % 3 ? 0.07 : 0.12), 1.1, C.tinte, { ...DRY, rz: -a }); }
};
const schwanz = (g: Geo): void => {
  const p = [[0, 0.2, 0], [0.2, -0.9, 0], [-0.12, -1.9, 0], [0.1, -2.7, 0]] as const;
  wire(g, p, 0.27, FELL, 14, 9, { snow: 0, glow: 0.22 });
  for (const [x, y] of [[0.17, -0.6], [0.1, -1.25], [-0.09, -1.8]] as const) g.cyl(0.3, 0.3, 0.22, x, y - 0.11, 0, C.kupfer, DRY, 10);
  // Messing heißt: Fass mich an.
  g.ball(0.46, 0.12, -2.95, 0, C.messing, { snow: 0, glow: 0.35 }, 12);
};
const zeiger = (l: number, w: number) => (g: Geo): void => void g.box(w, l, 0.03, 0, -0.1, 0, C.tinte, DRY);

export type TaktState = {
  /** −1 links … 1 rechts */ readonly takt: number;
  readonly blick: number; /** 0 offen … 1 schläft */ readonly müde: number;
  readonly ohren: number; readonly hüpf: number; readonly stunde: number;
};
export const taktgeber: Model<TaktState> = {
  ...bare, name: 'Taktgeber',
  area: { x0: -BREIT / 2 - 0.4, x1: BREIT / 2 + 0.4, z0: -1.4, z1: 1.6, top: BEIN + HOCH + 2.1 },
  base: (g) => {
    for (const s of [-1, 1]) {
      solder(g, s * 2.25, -0.55, 0.5, 14);
      g.cyl(0.17, 0.17, BEIN + 0.6, s * 2.25, 0, -0.55, C.zinn, DRY, 8);
    }
  },
  detail: () => undefined,
  parts: [
    { name: 'körper', at: [0, BEIN, 0], draw: körper },
    ...[-1, 1].flatMap((s) => [
      { name: `ohr${s}`, parent: 'körper', at: [s * 1.95, HOCH - 0.05, 0] as const, draw: (g: Geo) => { slab(g, `taktohr${s}`, ohr(1, s), 0.7, 0, 0, -0.35, FELL, { snow: 0.5, glow: 0.22 }); slab(g, `taktohrinnen${s}`, ohr(0.58, s), 0.04, 0, 0.22, 0.35, ROSA, DRY); } },
      { name: `pupille${s}`, parent: 'körper', at: [s * AUGE[0], AUGE[1], 1.09] as const, draw: (g: Geo) => { disc(g, 0.62, 0, 0, 0, C.eisen, { sx: 0.62 * 0.62 }, 18); disc(g, 0.13, 0.12, 0.3, 0.012, 0xffffff, still(1), 10); } },
      // Das Lid hängt am oberen Augenrand und wächst nach unten.
      { name: `lid${s}`, parent: 'körper', at: [s * AUGE[0], AUGE[1] + 1.04, 1.1] as const, draw: (g: Geo) => slab(g, 'taktlid', becher(2.1, 2.08, 1.03).map(([x, y]): P2 => [x, y - 2.08]), 0.05, 0, 0, 0.01, 0xaab3bc, { snow: 0, glow: 0.18 }) },
    ]),
    { name: 'stunde', parent: 'körper', at: [UHR[0], UHR[1], 1.12], draw: zeiger(0.72, 0.13) }, { name: 'minute', parent: 'körper', at: [UHR[0], UHR[1], 1.16], draw: zeiger(1, 0.08) },
    { name: 'schwanz', at: [0, BEIN, 0.5], draw: schwanz },
  ],
  pose: ({ takt, blick, müde, ohren, hüpf, stunde }) => {
    const p: Record<string, Pose> = { körper: { y: hüpf, rz: -takt * 0.025 }, schwanz: { rz: takt * 0.56, y: hüpf }, stunde: { rz: (-stunde / 12) * Math.PI * 2 }, minute: { rz: -(stunde % 1) * Math.PI * 2 } };
    for (const s of [-1, 1]) {
      p[`ohr${s}`] = { rz: s * ohren };
      p[`pupille${s}`] = { x: blick * BLICK };
      p[`lid${s}`] = { sy: Math.max(0.01, müde), show: müde > 0.02 };
    }
    return p;
  },
};
/** Zwei Schläge in drei Sekunden */
const TAKT = Math.PI / 1.5;
/** Bei ruhiger Bewegung schwingt er klein und hüpft nicht. */
export function taktStand(w: World, ruhig = false): TaktState {
  const strom = w.power.level[EIGEN]!, t = katze(w), { schwung, seit } = griff(w, TAKTGEBER), schlag = Math.sin(w.time * TAKT);
  // Die Katze kommt von rechts. Er hält den Schwanz still und ist auch im Dunkeln hellwach.
  const starr = t < 0 ? 0 : smooth(0, 2, t), wach = Math.max(strom, starr), kraft = strom * (1 - starr);
  const blinzelt = 1 - clamp(Math.abs(((w.time + 3) % 7.3) - 0.14) / 0.14);
  return {
    takt: schlag * kraft * (ruhig ? 0.35 : 1 + 0.45 * schwung), blick: clamp(-schlag * 1.7, -1, 1) * kraft * (1 - 0.6 * schwung) + starr,
    müde: Math.max(1 - wach, blinzelt * wach), ohren: starr * -0.12 + schwung * (ruhig ? 0.1 : 0.3) * Math.sin((Number.isFinite(seit) ? seit : 0) * 11),
    hüpf: ruhig ? 0 : schwung * 0.45 * Math.abs(Math.sin((Number.isFinite(seit) ? seit : 0) * 5)), stunde: w.hour,
  };
}
