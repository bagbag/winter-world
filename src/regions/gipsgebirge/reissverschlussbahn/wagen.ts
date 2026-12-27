import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { C, DRY, dreh, kreis, laterne, platte, put, rohr, type Model, type Pose, type V3 } from './kit.ts';
import { STEIG } from './masse.ts';
import { ZAHN_Y, type Fahrt, type Ort, type Trasse } from './trasse.ts';

/**
 * Hakens Wagen hängt am Schieber: vorn (bergauf) der Schieber mit Griff, dahinter das Zahnrad und drei Abteile.
 * Jedes Abteil bleibt für sich waagerecht, bei Steigung wird der Zug von selbst zur Treppe.
 * Ursprung ist der Schieber auf der Trasse, bergauf zeigt nach +z.
 */
export const BODEN = STEIG, LANG = 1.9;
const RAD = -1.62, ABTEIL = [-3.2, -5.9, -8.6] as const, R = 0.62;
/** Letztes Stück hinter dem Schieber; so weit muss er mindestens ab Tal stehen. */
export const ZUGLAENGE = 9.7;
/** Sitzflächen je Fahrgastabteil, relativ zur Abteilmitte. `ry` ist die Blickrichtung. */
export const SITZE: readonly { readonly at: V3; readonly ry: number }[] = [-0.48, 0.48].flatMap((x) => [{ at: [x, BODEN + 0.42, 0.66] as const, ry: Math.PI }, { at: [x, BODEN + 0.42, -0.66] as const, ry: 0 }]);
export const FAHRERSTAND: V3 = [-0.45, BODEN, 0.1];

export type WagenState = {
  /** Lage der Teile gegenüber dem Schieber, aus `fahrt` */
  readonly glieder?: Readonly<Record<string, Pose>>;
  /** Weg in Einheiten, dreht das Zahnrad */
  readonly weg?: number;
  /** Griff: 0 fährt, 1 angezogen */
  readonly bremse?: number;
};

/** Stellt den ganzen Wagen auf die Trasse: `ort` ist die Lage der Gruppe, `state` geht in `wagen.pose`. */
export function fahrt(t: Trasse, f: Fahrt, bremse = 0): { ort: Ort; state: WagenState } {
  const a = t.ort(f.at, f.seite), c = Math.cos(a.ry), s = Math.sin(a.ry), glieder: Record<string, Pose> = { schieber: { rx: -a.steigung } };
  const rel = (name: string, z: number) => {
    const q = t.ort(f.at + z, f.seite), dx = q.x - a.x, dz = q.z - a.z;
    let ry = q.ry - a.ry;
    ry -= Math.round(ry / TAU) * TAU;
    glieder[name] = { x: dx * c - dz * s, y: q.y - a.y, z: dx * s + dz * c - z, ry };
  };
  rel('zahnrad', RAD);
  ABTEIL.forEach((z, i) => rel(`abteil${i}`, z));
  return { ort: a, state: { glieder, weg: f.at, bremse } };
}

const ROST = C.rost, LACK = { snow: 0, glow: 0.05 };
/** Fahrgestell und Kasten, für alle Abteile gleich */
function kasten(g: Geo, zu: boolean): void {
  // Walzen laufen auf den Zähnen und sehen in jeder Neigung gleich aus
  for (const s of [-1, 1]) {
    g.cyl(0.36, 0.36, 0.44, s * 0.82, ZAHN_Y + 0.16, 0, C.eisen, { rz: Math.PI / 2, snow: 0 }, 16);
    g.cyl(0.17, 0.17, 0.5, s * 0.82, ZAHN_Y + 0.13, 0, C.messing, { rz: Math.PI / 2, snow: 0 }, 10);
    put(g, platte([[-0.12, 0.42], [0.12, 0.42], [0.72, 1.16], [-0.72, 1.16]], 0.1), C.eisen, { ry: Math.PI / 2, snow: 0 }, [s * 0.54, ZAHN_Y - 0.12, 0]);
  }
  g.box(2.2, 0.13, LANG, 0, BODEN - 0.13, 0, C.holzDunkel, DRY);
  // Stirnwände, links geschlossen, rechts Einstieg mit Kette
  for (const s of [-1, 1]) {
    g.box(2.2, 0.62, 0.09, 0, BODEN, s * (LANG / 2 - 0.05), ROST, LACK);
    g.box(2.24, 0.09, 0.13, 0, BODEN + 0.62, s * (LANG / 2 - 0.05), C.creme, LACK);
    g.box(2.22, 0.1, 0.1, 0, BODEN + 0.24, s * (LANG / 2 - 0.045), C.creme, LACK);
    for (const x of [-1, 1]) g.box(0.1, 1.72, 0.1, x * 1.04, BODEN, s * (LANG / 2 - 0.05), C.holzDunkel, DRY);
  }
  g.box(0.09, 0.62, LANG, 1.055, BODEN, 0, ROST, LACK);
  g.box(0.13, 0.09, LANG, 1.055, BODEN + 0.62, 0, C.creme, LACK);
  g.box(0.1, 0.1, LANG, 1.06, BODEN + 0.24, 0, C.creme, LACK);
  if (zu) rohr(g, [[-1.04, BODEN + 0.6, -0.85], [-1.05, BODEN + 0.42, 0], [-1.04, BODEN + 0.6, 0.85]], 0.025, C.messing, { snow: 0, n: 6, seg: 5 });
  g.box(0.35, 0.06, LANG * 0.7, -1.2, BODEN - 0.42, 0, C.messingDunkel, DRY);
  // Dach: gewölbt wie ein Dosendeckel
  const bogen: [number, number][] = Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 1.5; return [Math.sin(a) * 1.74, Math.cos(a) * 1.5 - 1.1]; });
  put(g, platte([...bogen, ...bogen.map(([x, y]): [number, number] => [x, y - 0.1]).reverse()], LANG + 0.02), C.creme, { snow: 0 }, [0, BODEN + 1.74, 0]);
  put(g, platte([...bogen.slice(1, 8).map(([x, y]): [number, number] => [x, y + 0.1]), ...bogen.slice(1, 8).map(([x, y]): [number, number] => [x, y - 0.02]).reverse()], LANG - 0.18), C.schnee, { snow: 0 }, [0, BODEN + 1.74, 0]);
  g.ball(0.08, 0, BODEN + 1.88, 0, C.warm, { snow: 0, glow: 2.4 }, 7);
  // Kuppelring zum Vordermann
  g.torus(0.17, 0.045, 0, BODEN - 0.12, LANG / 2 + 0.1, C.messing, { rx: Math.PI / 2, snow: 0 });
}

const fahrer = (g: Geo): void => {
  kasten(g, false);
  // Handrad, Klingel, Suppentopf nach oben, Vorhersagen nach unten
  g.cyl(0.05, 0.07, 0.8, -0.45, BODEN, 0.62, C.eisen, DRY, 7);
  g.torus(0.25, 0.04, -0.45, BODEN + 0.86, 0.6, C.messing, { rx: 1.2, snow: 0 });
  for (let i = 0; i < 3; i++) g.box(0.46, 0.03, 0.03, -0.45, BODEN + 0.84, 0.6, C.messing, { ry: (i * Math.PI) / 3, snow: 0 });
  dreh(g, [[0, 0.16], [0.05, 0.16], [0.09, 0.08], [0.15, 0], [0.12, 0], [0, 0.1]], -0.7, BODEN + 1.42, 0.8, C.messing, { snow: 0, seg: 10 });
  g.box(0.72, 0.42, 0.66, 0.6, BODEN, 0.45, C.holz, DRY);
  dreh(g, [[0, 0], [0.24, 0], [0.29, 0.06], [0.29, 0.36], [0.31, 0.38], [0.2, 0.46], [0, 0.49]], 0.6, BODEN + 0.42, 0.45, 0x4fa382, { snow: 0, seg: 14 });
  g.ball(0.05, 0.6, BODEN + 0.94, 0.45, C.messing, DRY, 6);
  for (const s of [-1, 1]) g.torus(0.07, 0.02, 0.6 + s * 0.3, BODEN + 0.72, 0.45, C.messing, DRY);
  for (let i = 0; i < 6; i++) g.cyl(0.06, 0.06, 0.56, 0.42 + (i % 3) * 0.16, BODEN + (i > 2 ? 0.12 : 0), -0.4 - (i > 2 ? 0.12 : 0), C.papier, { rx: 0.15 * (i % 2), rz: -0.1 + i * 0.05, snow: 0 }, 7);
  g.box(0.62, 0.32, 0.5, 0.58, BODEN, -0.46, C.holzHell, DRY);
  g.box(0.44, 0.06, 0.4, -0.5, BODEN + 0.42, -0.62, C.holzHell, DRY);
  g.box(0.08, 0.42, 0.3, -0.5, BODEN, -0.62, C.holzDunkel, DRY);
};
const fahrgast = (g: Geo): void => {
  kasten(g, true);
  for (const s of [-1, 1]) {
    g.box(1.95, 0.08, 0.42, 0, BODEN + 0.34, s * 0.68, C.holzHell, DRY);
    g.box(1.85, 0.34, 0.06, 0, BODEN, s * 0.52, C.holzDunkel, DRY);
    for (const x of [-0.48, 0.48]) g.box(0.74, 0.05, 0.36, x, BODEN + 0.42, s * 0.67, s * x > 0 ? 0x2f6d76 : 0xd8a03c, DRY);
    for (let i = 0; i < 2; i++) g.box(1.9, 0.12, 0.05, 0, BODEN + 0.78 + i * 0.2, s * 0.87, C.holzHell, DRY);
  }
  // Skihalter und Schneeschuhe außen
  g.box(0.12, 0.08, 1.3, 1.18, BODEN + 0.42, 0, C.messingDunkel, DRY);
};

export const wagen: Model<WagenState> = {
  name: 'Hakens Wagen',
  area: { x0: -1.45, x1: 1.35, z0: -9.7, z1: 2.7, top: 4.2 },
  base: () => {}, detail: () => {},
  parts: [
    {
      name: 'schieber', at: [0, 0, 0],
      draw: (g) => {
        const b = { snow: 0, glow: 0.08 };
        // Herzform: zwei Flügel drücken die Zähne auseinander, das schmale Ende führt sie
        const form: [number, number][] = [[-0.62, -1.3], [0.62, -1.3], [0.86, -0.7], [1.32, 0.35], [1.36, 0.8], [1.12, 1.2], [0.6, 1.38], [0.2, 1.24], [0, 1.02], [-0.2, 1.24], [-0.6, 1.38], [-1.12, 1.2], [-1.36, 0.8], [-1.32, 0.35], [-0.86, -0.7]];
        put(g, platte(form, 0.26, [], 0.06), C.messing, { ...b, rx: -Math.PI / 2, ry: Math.PI }, [0, ZAHN_Y + 0.2, 0]);
        put(g, platte(form.map(([x, y]) => [x * 0.72, y * 0.72]), 0.1, [], 0.03), 0xe8b659, { ...b, rx: -Math.PI / 2, ry: Math.PI }, [0, ZAHN_Y + 0.36, 0]);
        for (const s of [-1, 1]) {
          g.box(0.12, 0.22, 1.1, s * 1.2, 0.34, -0.55, C.messingDunkel, b);
          laterne(g, s * 0.86, ZAHN_Y + 0.4, -0.82, 1.1);
        }
        g.box(0.3, 0.55, 0.9, 0, -0.3, 0.1, C.messingDunkel, b);
        // Bügel für den Griff
        rohr(g, [[0, 0.5, -0.8], [0, 1.02, -0.6], [0, 1.2, 0], [0, 1.02, 0.6], [0, 0.5, 0.8]], 0.13, C.messing, { ...b, n: 14, seg: 8 });
        // Deichsel zum ersten Abteil
        g.beam([0, 0.75, -1.1], [0, 0.8, -1.9], 0.07, C.eisen, DRY);
      },
    },
    {
      name: 'griff', at: [0, 1.2, 0],
      draw: (g) => {
        const b = { snow: 0, glow: 0.08 };
        g.torus(0.24, 0.06, 0, 0.12, 0, C.messing, b);
        const p: [number, number][] = [[-0.2, 0.3], [0.2, 0.3], [0.42, 0.75], [0.46, 1.9], [0.3, 2.2], [-0.3, 2.2], [-0.46, 1.9], [-0.42, 0.75]];
        put(g, platte(p, 0.13, [kreis(0.11, 0, 0.5, 8), kreis(0.25, 0, 1.78, 12)], 0.025), C.messing, b);
        // Eingeprägter Haken: so heißt der Mann
        for (const s of [-1, 1]) for (const [q, w] of [[kreis(0.27, 0, 1.12, 12), 0.02]] as const) put(g, platte(q, w), ROST, b, [0, 0, s * 0.07]);
        for (const s of [-1, 1]) rohr(g, [[-0.02, 1.3, s * 0.1], [0, 1.1, s * 0.1], [0.08, 1, s * 0.1], [0.14, 1.07, s * 0.1]], 0.03, C.creme, { snow: 0, n: 7, seg: 5 });
      },
    },
    {
      name: 'zahnrad', at: [0, ZAHN_Y + 0.42, RAD],
      draw: (g) => {
        const z = 11, p: [number, number][] = [];
        for (let i = 0; i < z; i++) for (const [q, r] of [[0, R - 0.12], [0.18, R - 0.12], [0.3, R + 0.04], [0.68, R + 0.04], [0.8, R - 0.12]] as const) { const a = ((i + q) / z) * TAU; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
        put(g, platte(p, 0.3, [0, 1, 2, 3].map((i) => kreis(0.11, Math.cos((i / 4) * TAU) * 0.29, Math.sin((i / 4) * TAU) * 0.29, 8))), C.messing, { ry: Math.PI / 2, snow: 0, glow: 0.07 });
        g.cyl(0.09, 0.09, 0.7, 0, -0.35, 0, C.eisen, { rz: Math.PI / 2, snow: 0 }, 8);
      },
    },
    { name: 'abteil0', at: [0, 0, ABTEIL[0]], draw: fahrer },
    { name: 'abteil1', at: [0, 0, ABTEIL[1]], draw: fahrgast },
    { name: 'abteil2', at: [0, 0, ABTEIL[2]], draw: fahrgast },
  ],
  pose: ({ glieder = {}, weg = 0, bremse = 0 }) => {
    const rx = glieder.schieber?.rx ?? 0;
    return { ...glieder, zahnrad: { ...glieder.zahnrad, rx: weg / R }, griff: { y: 1.2 * (Math.cos(rx) - 1), z: 1.2 * Math.sin(rx), rx: rx + 0.75 - bremse * 1.35 } };
  },
  lamps: [{ x: 0, y: 1, z: 1.6, r: 5, color: C.warm, power: 0.8 }, { x: 0, y: 2.5, z: -6, r: 5, color: C.warm, power: 0.55 }],
  windows: [], signs: [], smokes: [],
};
