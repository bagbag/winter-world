import { aufSitz } from '../../../sim/sitz.ts';
import { TAU, approach, clamp, lerp, smooth } from '../../../core/math.ts';
import { HOUR } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';
import type { Model, Pose } from '../../model.ts';
import { WARE } from '../../model.ts';
import { place } from '../../place.ts';
import { C, DRY, button, hoop, lathe } from '../bauplaetze/kit.ts';
import { C as PAPPE, board, cross, lath, pencil, plate, tape } from '../rathaus/kit.ts';
import { gang } from '../../../sim/katzengang.ts';
import { radlauf } from '../../klemmenau/katzenwarte/tapp.ts';
import { griff } from '../../../sim/griffe.ts';
import { stürmt } from './bank.ts';
import { EINSTIEG, KABINENSITZ, KABINENZ, KLEBEBANDRAD, RAD, kabine } from './lage.ts';
import { JUBELT, RÜCKT, begleitet, besetzt, jubelt, nachwinken, nebenan } from './platz.ts';

/** Das Klebebandrad: eine Klebebandrolle auf vier Bleistiften, davor an Zapfen die Joghurtbecher. Ursprung ist der Boden unter der Achse. */
const HALF = Math.PI / 2, { r: R, y: H, kabinen: N } = RAD, ROLLE = -1.45, SITZ = KABINENZ - RAD.z, BEIN = 2.75;
const BECHER = [WARE.band, WARE.mehl, WARE.papier, WARE.holz, WARE.glas] as const, LICHT = [0xffd27a, 0xff6a5a, 0x8fd0ff] as const;

function rolle(g: Geo): void {
  // Bandwickel, innen der Pappkern
  g.add(lathe([[6.75, -0.55], [8.15, -0.55], [8.15, 0.55], [6.75, 0.55]], 44), 0, 0, ROLLE, 1, 1, 1, 0xe8c56a, { rx: HALF, snow: 0.15, glow: 0.3 });
  g.add(lathe([[6.78, 0.6], [6.4, 0.6], [6.4, -0.6], [6.78, -0.6], [6.78, 0.6]], 44), 0, 0, ROLLE, 1, 1, 1, PAPPE.pappe, { rx: HALF, snow: 0 });
  // Speichen aus Linealen
  for (let i = 0; i < 3; i++) g.box(13, 0.62, 0.08, 0, -0.31, ROLLE + 0.09 * (i - 1), i === 1 ? 0xf0c987 : C.leiste, { snow: 0, rz: (i * Math.PI) / 3 });
  for (const s of [-1, 1]) {
    button(g, 1.05, 0, 0, ROLLE + s * 0.35, s > 0 ? WARE.band : WARE.papier);
    for (let i = 0; i < 27; i++) { const a = (i / 27) * TAU; g.ball(0.18, Math.cos(a) * 7.45, Math.sin(a) * 7.45, ROLLE + s * 0.6, LICHT[i % 3]!, { glow: 3, snow: 0 }, 5); }
  }
  // Zapfen für die Becher
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU; g.beam([Math.sin(a) * R, -Math.cos(a) * R, ROLLE], [Math.sin(a) * R, -Math.cos(a) * R, SITZ + 0.25], 0.11, C.stahl, DRY); }
  g.beam([0, 0, -BEIN - 0.4], [0, 0, BEIN + 0.4], 0.28, C.stahl, DRY);
  // Das lose Ende, das nie jemand findet
  for (const [x, y, rz] of [[8.35, 0.5, 1.6], [8.5, 1.5, 1.25], [8.8, 2.35, 0.75]] as const) g.box(1.1, 0.05, 1.05, x, y - 0.025, ROLLE, 0xf0d58c, { snow: 0, rz });
}
export const becher = BECHER.map((farbe) => (g: Geo): void => {
  const b = -2.25;
  g.add(lathe([[0, b], [0.68, b], [0.93, b + 1.05], [1, b + 1.09], [0.93, b + 1.12], [0.86, b + 1.05], [0.62, b + 0.1], [0, b + 0.1]], 14), 0, 0, 0, 1, 1, 1, farbe, { snow: 0.1 });
  for (const s of [-1, 1]) g.beam([s * 0.93, b + 1.05, 0], [0, 0, 0], 0.04, C.stahl, DRY);
  g.box(1.46, 0.06, 0.4, 0, -KABINENSITZ - 0.06, -0.04, C.leiste, DRY);
  // Licht unter dem Dach
  g.ball(0.13, 0, -0.55, -0.5, C.warm, { glow: 2.4, snow: 0 }, 5);
});

/** Dach aus einem Papierförmchen. Wer selbst im Becher sitzt, sieht die Welt statt des Papiers. */
export const dach = BECHER.map((farbe) => (g: Geo): void => void g.cone(1.12, 0.5, 0, -0.42, 0, farbe === WARE.mehl ? WARE.salz : WARE.mehl, { snow: 0.6 }, 10));

/** Aludeckel mit Lasche: Bei Sturm sind die Becher zu. */
function deckel(g: Geo): void {
  g.cyl(1.05, 1.05, 0.045, 0, 0, 0, 0xdfe5ea, { snow: 0.3 }, 14);
  g.box(0.42, 0.045, 0.34, 0.25, -0.004, 1.1, 0xdfe5ea, { snow: 0, ry: 0.2 });
  g.cyl(0.6, 0.6, 0.02, 0, 0.045, 0, WARE.band, DRY, 10);
}
/** Oberkante eines Bechers unter seiner Aufhängung */
const RAND = -1.12;

type Radstand = {
  readonly weg: number; readonly zeit: number; /** 1: steht. Die Becher schaukeln aus. */ readonly halt: number;
  /** Wie weit der Deckel eines Bechers offen ist: 0 liegt auf … 1 fort */ readonly offen: (i: number) => number;
  /** Wie sehr ein Becher schaukelt */ readonly schwung: (i: number) => number;
  /** Der Betrachter sitzt darin. */ readonly selbst: (i: number) => boolean;
};
/** Das Schild klebt vorn unten am rechten Bein, wo es beim Einsteigen niemandem die Aussicht nimmt. Die Rückseite liest, wer darüber hinwegfährt. */
const SCHILD = plate('Klebebandrad. Bitte nicht am Ende ziehen', 6, 1.75, 3.64, 0, 3.4, 0.9), HINTEN = plate('Gute Fahrt!', 6, 1.75, 3.57, Math.PI, 3.4, 0.9);

const rad: Model<Radstand> = {
  name: 'Klebebandrad', area: { x0: -6.6, x1: 7.2, z0: -4.2, z1: 5, top: 18.8 },
  base: (g) => {
    for (const s of [-1, 1]) {
      pencil(g, [-5.6, 0, s * (BEIN + 0.45)], [0.5, H + 1.1, s * BEIN], 0.36, s > 0 ? WARE.glas : WARE.band, { snow: 0.3 });
      pencil(g, [5.6, 0, s * (BEIN + 0.45)], [-0.5, H + 1.1, s * (BEIN + 0.1)], 0.36, s > 0 ? WARE.papier : WARE.holz, { snow: 0.3 });
      for (const x of [-5.6, 5.6]) g.cyl(0.85, 0.95, 0.35, x, 0, s * (BEIN + 0.45), C.gummi, { snow: 0.4 }, 10);
    }
    // Hinten hält ein Lineal die Beine, vorn wäre es beim Einsteigen im Weg.
    lath(g, [-3.8, 3.4, -BEIN - 0.3], [3.8, 3.4, -BEIN - 0.3], 0.2, 0.4, C.leiste, { snow: 0.6 });
    board(g, SCHILD);
    // Zwei Streifen Klebeband, oben und unten vom Schild aufs Bein
    for (const [x, y] of [[4.5, 2.03], [5.28, 0.58]] as const) tape(g, x, y, 3.655, 1.05, 0.46, { rz: 2.06 });
  },
  detail: (g) => {
    for (const s of [-1, 1]) cross(g, 0, H + 0.35, s * (BEIN + 0.5), 2.4, { ry: s > 0 ? 0 : Math.PI });
    // Vorn liegt der Streifen längs auf dem Bein, sonst hinge er den Fahrgästen vor der Nase.
    tape(g, -3.46, 4, BEIN + 0.75, 1.5, 0.5, { rz: 1.08 }); tape(g, -3.6, 4, -BEIN - 0.75, 1.5, 0.5, { rz: 0.4, ry: Math.PI });
    // Einstieg: ein Bierdeckel als Podest, ein Faden für die Schlange, eine zweite Rolle als Ersatzrad
    g.cyl(1.25, 1.25, 0.05, 0, 0, 3.6, PAPPE.papier, { snow: 0.1 }, 20);
    for (const x of [-1.8, -3.4, -5]) { g.beam([x, 0, 4.6], [x, 1, 4.6], 0.04, C.stahl, DRY); g.ball(0.13, x, 1, 4.6, WARE.band, { snow: 0.3 }, 7); }
    g.beam([-1.8, 0.85, 4.6], [-5, 0.85, 4.6], 0.03, WARE.band, DRY);
    hoop(g, 0.5, 0.13, 6.5, 0.12, 4.2, 0xe8c56a, { snow: 0.3, rx: HALF });
  },
  parts: [
    { name: 'rad', at: [0, H, 0], draw: rolle },
    ...Array.from({ length: N }, (_, i) => ({ name: `becher-${i}`, at: [0, 0, 0] as const, draw: becher[i % becher.length]! })),
    ...Array.from({ length: N }, (_, i) => ({ name: `dach-${i}`, parent: `becher-${i}`, at: [0, 0, 0] as const, draw: dach[i % dach.length]! })),
    ...Array.from({ length: N }, (_, i) => ({ name: `deckel-${i}`, parent: `becher-${i}`, at: [0, RAND, 0] as const, draw: deckel })),
  ],
  pose: ({ weg, zeit, halt, offen, schwung, selbst }) => {
    const out: Record<string, Pose> = { rad: { rz: (weg / RAD.umlauf) * TAU } };
    for (let i = 0; i < N; i++) {
      const k = kabine(weg, i), auf = offen(i);
      out[`becher-${i}`] = { x: k.x - RAD.x, y: k.y, z: SITZ, rz: Math.sin(zeit * (1.3 + halt * 0.6) + i * 2) * (0.05 + halt * 0.09) * schwung(i) };
      out[`dach-${i}`] = { show: !selbst(i) };
      // Er klappt nach hinten weg.
      out[`deckel-${i}`] = { show: auf < 1, y: auf * 0.5, z: -auf * 0.9, rx: -auf * 1.5 };
    }
    return out;
  },
  lamps: [{ x: 0, y: 6, z: 3, r: 14, color: 0xffcf8a, power: 0.8 }], windows: [], smokes: [],
  signs: [SCHILD, HINTEN],
};
/** In jedem zweiten Becher sitzt tagsüber ein Kind, die übrigen gehören den Bewohnern (`rad` in rathaus/life.ts). */
const kind = (i: number): Folk => ({ x: 0, y: 0, z: KABINENZ, heading: 0, phase: i * 1.7, size: 0.8, coat: (i * 0.37 + 0.1) % 1, hat: (i * 0.61 + 0.3) % 1, pose: 'sitz', hold: '', carry: false, alpha: 0, name: 'Testfahrer', kind: 'kind' });

/** So lange dauert der Weg vom Becher in die Schlange und wieder zurück, in Sekunden. Der Hopser über den Rand ist ein Teil davon. */
const GEHT = 3.4, HOPP = 0.3;
/** Hier warten die Kinder den Sturm ab: hinter dem Faden für die Schlange. */
const wartet = (n: number): readonly [x: number, z: number] => [RAD.x - 2.2 - n * 0.75, RAD.z + 5.5 + (n % 2) * 0.35];

/** Wird es Abend, gehen sie hinter die Ehrentribüne heim, und morgens kommen sie von dort. Je Kind ein Stück versetzt. */
const HEIM = [[RAD.x - 5, 142.7], [290.5, 143.3], [282.6, 137.4]] as const, HEIMWEG = 16;
function heimweg(n: number, k: number): readonly [x: number, z: number, heading: number] {
  const p = [wartet(n), ...HEIM.map(([x, z]) => [x, z + (n % 2) * 0.5] as const)], l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]));
  let s = k * l.reduce((a, b) => a + b), i = 0;
  while (i < l.length - 1 && s > l[i]!) s -= l[i++]!;
  const a = p[i]!, b = p[i + 1]!, t = clamp(s / l[i]!);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(b[0] - a[0], b[1] - a[1])];
}
const tags = (hour: number): boolean => hour > 8.5 && hour < 20.8;

export function klebebandrad(site: Site): { figures: Folk[]; update: (w: World, calm?: boolean) => void } {
  const turm = place(site, rad, [RAD.x, 0, RAD.z]), figures = [1, 3, 5, 7, 9].map(kind);
  // Aus- und eingestiegen wird nur unten: Bis ein Becher dort war, gilt für ihn noch das alte Wetter.
  const becher = Array.from({ length: N }, () => ({ runde: Number.NaN, zu: false, seit: -Infinity })), draußen = figures.map(() => 0), /** Anteil des Heimwegs */ fort = figures.map(() => 0);
  let war: World | null = null, zeit = 0, ruhig = -Infinity;
  /** Sekunden, seit der Becher unten war */
  const unten = (w: World, i: number): number => kabine(w.rad, i).a * RAD.umlauf;
  return {
    figures,
    update: (w, calm = false) => {
      const neu = w !== war, sturm = stürmt(w), dt = clamp(w.time - zeit, 0, 0.5);
      if (neu) [war, ruhig] = [w, -Infinity];
      zeit = w.time;
      if (sturm) ruhig = w.rad;
      becher.forEach((b, i) => {
        const runde = Math.floor(w.rad / RAD.umlauf + i / N), weiter = runde - b.runde;
        if (weiter === 0 && !neu) return;
        b.runde = runde;
        // Nach einem Zeitsprung ist längst umgestiegen. Sonst bleibt der Deckel eines Kinderbechers zu, bis das Kind ihn unten erwartet.
        const sprung = neu || weiter !== 1, n = (i - 1) / 2, kind = i % 2 === 1, zu = sturm || (!sprung && b.zu && kind && fort[n]! < 1);
        if (kind && sprung) [draußen[n], fort[n]] = zu ? [1, tags(w.hour) ? 0 : 1] : [0, 0];
        else if (kind && zu !== b.zu) {
          // Aus einem leeren Becher steigt niemand aus, und nachts ist auch niemand mehr da, der einsteigt.
          const leer = !zu || !figures[n]!.alpha;
          [draußen[n], fort[n]] = [zu && leer ? 1 : 0, zu && leer ? 1 : 0];
        }
        if (zu !== b.zu || sprung) Object.assign(b, { zu, seit: sprung ? -Infinity : w.time });
      });
      // Wer am Rad schubst, bringt die Becher zum Schaukeln, und die Kinder jubeln. Schneller dreht es nicht: Unten steigen gerade welche ein.
      const juhu = jubelt(w), { schwung: schub } = griff(w, KLEBEBANDRAD);
      turm.pose({
        weg: w.rad, zeit: w.time, halt: 1 - radlauf(w),
        offen: (i) => { const { zu, seit } = becher[i]!; return zu ? 1 - smooth(1.2, 2.2, w.time - seit) : smooth(0, 0.6, w.time - seit); },
        selbst: (i) => besetzt(w, i),
        schwung: (i) => (besetzt(w, i) ? 0 : 1 + 2.2 * Math.max(schub * (calm ? 0.4 : 1), smooth(0, 0.5, juhu) * (1 - smooth(JUBELT - 1, JUBELT, juhu)))),
      });
      figures.forEach((f, n) => {
        const i = n * 2 + 1, { a, x, y } = kabine(w.rad, i), t = unten(w, i), stieg = w.hour - t / HOUR, mit = besetzt(w, i), bald = RAD.umlauf - t;
        // Es zählt die Stunde des letzten Halts unten. Neben dem Betrachter bleibt das Kind sitzen.
        f.alpha = tags(stieg) || (begleitet(w, i) && f.alpha > 0) ? 1 : 0;
        const b = becher[i]!;
        // Kommt der Becher nach dem Sturm herunter, geht erst der Deckel auf, dann läuft das Kind los.
        if (b.zu && !sturm && !fort[n] && tags(w.hour) && w.rad > ruhig && bald < GEHT + 0.4 && bald > GEHT) Object.assign(b, { zu: false, seit: w.time });
        const d = (draußen[n] = approach(draußen[n]!, b.zu ? 1 : 0, dt / GEHT));
        f.heading = 0;
        f.gruss = 0;
        delete f.gaze;
        if (d > 0) {
          const k = (fort[n] = approach(fort[n]!, d === 1 && !tags(w.hour) ? 1 : 0, dt / HEIMWEG));
          f.alpha = clamp((1 - k) * HEIMWEG);
          if (k > 0) {
            const [hx, hz, heading] = heimweg(n, k);
            Object.assign(f, { x: hx, y: 0, z: hz, pose: 'geh', heading: heading + (tags(w.hour) ? Math.PI : 0) });
            return;
          }
          const [wx, wz] = wartet(n), sx = EINSTIEG[0] - 0.9, sz = EINSTIEG[1] + 0.9, h = clamp(d / HOPP), g = clamp((d - HOPP) / (1 - HOPP));
          f.x = lerp(lerp(x, sx, h), wx, g);
          f.z = lerp(lerp(KABINENZ, sz, h), wz, g);
          f.y = lerp(aufSitz(y - KABINENSITZ, f.size), 0, h) + 1.3 * Math.sin(h * Math.PI);
          f.pose = h < 1 ? 'jubel' : g < 1 ? 'geh' : 'frier';
          if (g > 0 && g < 1) f.heading = Math.atan2(wx - sx, wz - sz) + (b.zu ? 0 : Math.PI);
          return;
        }
        f.x = x + (mit ? RÜCKT : 0);
        f.y = aufSitz(y - KABINENSITZ, f.size);
        f.z = KABINENZ;
        // Steht das Rad, schaukeln sie und jubeln erst recht. Geht die Katze vorbei, winken sie.
        f.pose = (a > 0.36 && a < 0.64 && !mit) || juhu < JUBELT || (schub > 0.15 && !mit) || radlauf(w) < 0.5 || gang(w) > 12 ? 'sitzjubel' : 'sitz';
        if (mit) {
          nebenan(f.alpha ? f : null);
          f.gaze = { turn: juhu < JUBELT ? -1.1 : -0.25, nod: 0 };
        } else if (nachwinken(w, i)) f.gruss = 1;
      });
    },
  };
}
