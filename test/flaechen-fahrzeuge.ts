/** Stellt jedes Fahrzeug so zusammen, wie es der Fuhrpark tut: außen in beiden Feinheiten und aus der Ferne, innen beim Mitfahren */
import * as THREE from 'three';
import './wechsel-ansicht.ts';
import type { Look, Ride } from '../src/view/rolling/types.ts';
import { teileVon, type Teil } from './flaechen.ts';

/** Ab hier grob, ab da die Fernfassung: `NEAR` und `MID` in rolling/fleet.ts, mit dem Spielraum beim Wechseln */
const SICHT = { fein: [0, 8.5], grob: [8, 127], fern: [120, Infinity] } as const;
const nur = (l: Teil[], sicht: readonly [number, number]): Teil[] => l.map((t) => Object.assign(t, { sicht }));

const { Geo } = await import('../src/view/geo.ts');
const { Depot, mat } = await import('../src/view/rolling/kit.ts');
const { STOCK, CONSISTS } = await import('../src/view/rolling/fleet.ts');
const { COMMON } = await import('../src/view/rolling/coaches.ts');
const { ROAD, ROAD_COMMON, ROAD_LEN, carLook } = await import('../src/view/rolling/road.ts');
const DACH = Object.keys(ROAD_COMMON).filter((k) => k.startsWith('dach/')).map((k) => k.slice(5));
const { FAR_LOADS, FAR_FLOOR } = await import('../src/view/rolling/wagons.ts');

/** Längen wie in der Simulation: Davon hängt ab, wo Räder und Drehgestelle stehen. */
const LEN: Readonly<Record<string, number>> = { ...ROAD_LEN,
  dampflok: 5.6, tender: 2.6, personenwagen: 6.4, speisewagen: 6.4, gepäckwagen: 5.6, päckchenlok: 5.6, päckchenwagen: 5, begleitwagen: 3.4, brummer: 7.2,
  ...Object.fromEntries(Object.values(CONSISTS).flatMap((z) => z.map(([, len, id]) => [id, len]))) };
const lenOf = (id: string): number => {
  const l = LEN[id] ?? LEN[id.split('/')[0]!] ?? (id.startsWith('auto/kombi/') ? LEN.kombi : id.startsWith('auto/') ? LEN.pkw : undefined);
  if (!l) throw new Error(`Länge fehlt: ${id}`);
  return l;
};

type Draw = Look['far'];
type Sammler = InstanceType<typeof Geo>;
/** Der Sammler des Fuhrparks spart Rückseiten; wer ihn nicht nimmt, prüft Flächen, die es nicht gibt. */
let Sheet: new (rough: boolean) => Sammler;
new Depot({ probe: (g) => { Sheet = g.constructor as typeof Sheet; g.box(1, 1, 1, 0, 0, 0, 0); } }, 1);

export const LOOKS: Readonly<Record<string, Look>> = { ...STOCK, ...ROAD,
  // Jede Dachlast auf jedem Dach, je einmal
  ...Object.fromEntries(['limousine', 'flitzer', 'kombi', 'forst'].flatMap((s) => DACH.map((l) => [`auto/${s}/${l}`, carLook(`auto/${s}/${l}/4`)] as const))) };
const parts: Record<string, Draw> = { ...COMMON, ...ROAD_COMMON };
for (const l of Object.values(LOOKS)) Object.assign(parts, l.parts);

const cast = new Map<string, Sammler['parts']>();
const formOf = (name: string, draw: Draw, rough: boolean): Sammler['parts'] => {
  const key = `${name}/${rough}`;
  let p = cast.get(key);
  if (!p) {
    const g = new Sheet(rough);
    draw(g);
    cast.set(key, (p = g.parts));
  }
  return p;
};
/** Zustand: Schnee, Türen und Klappen, Arbeit, Menschen am Platz */
export type Stand = { readonly snow: number; readonly open: number; readonly work: number; readonly folk: boolean };
export const STÄNDE: readonly Stand[] = [{ snow: 0, open: 0, work: 0, folk: true }, { snow: 1, open: 1, work: 1, folk: false }];

export function außen(id: string, look: Look, level: 0 | 1, stand: Stand, hides: readonly string[] = []): Teil[] {
  const out: Teil[] = [], wo = `${id} ${level ? 'grob' : 'fein'}${stand.snow ? ' offen' : ''}`, a = new THREE.Matrix4();
  const r: Ride = {
    body: new THREE.Matrix4(), len: lenOf(id), seed: 0.37, time: 3.7, v: 2, way: 0.21, level, night: 0, fill: 1, light: 1, hue: 0.4, brake: 1, steer: 0, tour: 1, taken: new Set(), ridden: hides.length > 0, ...stand,
    track: (z) => new THREE.Matrix4().makeTranslation(0, 0, z),
    put: (name, at, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, color) => {
      if (hides.includes(name) || (hides.length && name.startsWith('gast/'))) return;
      const draw = parts[name];
      if (!draw) throw new Error(`Teil fehlt: ${name}`);
      out.push(...teileVon(formOf(name, draw, level === 1), wo, 'wagen', new THREE.Matrix4().multiplyMatrices(at, mat(a, x, y, z, rx, ry, rz, sx, sy, sz)), color));
    },
    puff: () => undefined, every: () => false, tick: () => false,
  };
  look.show(r);
  return nur(out, level ? SICHT.grob : SICHT.fein);
}
export function fern(id: string, look: Look): Teil[] {
  const wo = `${id} fern`, one = (draw: Draw, m = new THREE.Matrix4()): Teil[] => {
    const g = new Sheet(false);
    draw(g);
    return teileVon(g.parts, wo, 'wagen', m);
  };
  const load = FAR_LOADS[`${id.replace('wagen', '')}/fern`], out = one(look.far);
  if (load) out.push(...one(load, new THREE.Matrix4().makeTranslation(0, FAR_FLOOR, 0)));
  if (look.tow) for (const d of [look.tow.far, look.tow.load]) out.push(...one(d, new THREE.Matrix4().makeTranslation(0, 0, look.tow.z)));
  return nur(out, SICHT.fern);
}
/** Wagen, in dem man sitzt: Innenraum, dazu die Außenansicht ohne das, was er ersetzt */
export function innen(id: string, look: Look): Teil[] {
  if (!look.cabin) return [];
  const g = new Geo();
  look.cabin.draw(g);
  return [...teileVon(g.parts, `${id} innen`), ...außen(id, look, 0, STÄNDE[0]!, look.cabin.hides)];
}
