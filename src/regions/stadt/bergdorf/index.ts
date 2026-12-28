import { heightAt } from '../../../world/layout.ts';
import type { Model } from '../../model.ts';
import { alm, almDach, almRaum, feuerzeit } from './alm.ts';
import { HANG, hang, heuschober, holzmiete } from './hang.ts';
import { kapelle, kapelleOffen, kapelleRaum, laeuten } from './kapelle.ts';
import type { Ground, Raum } from './kit.ts';
import { backofen, brunnen, hornschlitten, packstation, schlittenplatz, sonnenterrasse } from './platz.ts';
import { FELL, type Ziege } from './ziegen.ts';

export { Herde, ziege, ziegenPose, FELL, type Haltung, type Ziege } from './ziegen.ts';
export { SITZE } from './platz.ts';
export { WEGE } from './hang.ts';
export { laeuten } from './kapelle.ts';

/** Was die Bauwerke von der Welt wissen müssen. */
export type Lage = { readonly hour: number; readonly time: number; /** Sekunden seit dem letzten Anläuten */ readonly glocke: number; /** Ausschlag der Glocke von fremder Hand in rad */ readonly zug?: number };
export type Place = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
/** Ein Bauwerk an seinem Ort. `pose` ist bereits mit dem Tageslauf verbunden. */
export type Placed = Place & { readonly model: Omit<Model<never>, 'pose'>; readonly pose: (l: Lage) => ReturnType<Model['pose']>; readonly raum?: Raum };

const put = <S>(model: Model<S>, x: number, z: number, ry: number, state: (l: Lage) => S, y = heightAt(x, z)): Placed => ({ model, x, y, z, ry, pose: (l) => model.pose(state(l)) });
const between = (h: number, a: number, b: number): number => (h > a && h < b ? 1 : 0);
/** Weich zwischen 0 und 1 pendeln, mit Pausen an beiden Enden */
const swing = (t: number, period: number): number => Math.min(1, Math.max(0, 0.5 + 0.9 * Math.sin((t / period) * Math.PI * 2)));
const slope = (x: number, y: number, z: number, ry: number): Ground => (lx, lz) => heightAt(x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)) - y;
const stadel = (x: number, y: number, z: number, ry: number): Placed => put(heuschober(slope(x, y, z, ry)), x, z, ry, () => ({ tor: 1 }), y);

export const ALM = { x: 71.8, z: -20.88 } as const;
/** Lagen in Tischkoordinaten. Alles liegt im Grundstück 53 bis 75,5 / −37 bis −19. */
export const BERGDORF: readonly Placed[] = [
  { ...put(kapelle, 66.8, -25.2, 0, (l) => ({ glocke: laeuten(l.glocke) + (l.zug ?? 0), tuer: kapelleOffen(l.hour) })), raum: kapelleRaum },
  { ...put(alm, ALM.x, ALM.z, 0, (l) => ({ ruehren: l.time * 1.9, kessel: between(l.hour, 6, 11) || between(l.hour, 16, 20) ? 0 : 1, feuer: feuerzeit(l.hour) * (0.85 + 0.15 * Math.sin(l.time * 9)), gatter: between(l.hour, 8, 17), laibe: 7 + (Math.floor(l.time / 660) % 5) })), raum: almRaum },
  put(brunnen, 63.5, -23.7, 0, (l) => ({ bart: 1, t: l.time })),
  put(backofen, 62.35, -29.05, 0, (l) => ({ glut: between(l.hour, 5, 19), tuer: between(l.hour, 6, 18), schieber: swing(l.time, 9), brote: Math.floor(Math.min(6, Math.max(0, (l.hour - 6) * 1.2))) })),
  put(packstation, 60.4, -24.2, -Math.PI / 2, (l) => ({ fach: [0, 1, 2, 3, 4, 5].map((i) => l.hour > 9 + i * 0.7 && l.hour < 15 + ((i * 5) % 6)), fahne: between(l.hour, 9, 20) })),
  put(hornschlitten, 62.9, -21.9, Math.PI / 2, (l) => ({ last: l.hour > 9 && l.hour < 17 ? 4 : 0 })),
  put(schlittenplatz, 57.0, -19.55, 0, () => ({ frei: 3 })),
  put(sonnenterrasse, 67.75, -20.53, 0, (l) => ({ schirm: between(l.hour, 9, 16.5) })),
  put(holzmiete, 66.35, -29.8, 0, () => undefined),
  stadel(62.15, 14.75, -36.1, 0.05),
  stadel(73.85, 14.0, -29.5, 0.25),
  { ...put(hang, HANG.x, HANG.z, 0, () => undefined, HANG.y) },
];

/** Fünf Ziegen und ein Kitz über den Tag. Nachts liegen alle im Stall. */
export function ziegen({ hour, time }: Lage): Ziege[] {
  const F = heightAt(ALM.x, ALM.z) + 0.36, in_ = (x: number, z: number) => ({ x: ALM.x + x, y: F, z: ALM.z + z }), on = (x: number, z: number) => ({ x, y: heightAt(x, z), z });
  if (hour < 7 || hour > 19) return [
    { ...in_(0.75, -0.25), ry: 0.4, haltung: 'liegt', t: time, groesse: 1, fell: FELL.weiss },
    { ...in_(1.45, -0.3), ry: -0.5, haltung: 'liegt', t: time + 3, groesse: 1, fell: FELL.falb },
    { ...in_(0.72, 0.62), ry: 1.2, haltung: 'liegt', t: time + 5, groesse: 0.95, fell: FELL.braun },
    { ...in_(1.4, 0.45), ry: 2.6, haltung: 'steht', t: time + 8, groesse: 0.95, fell: FELL.grau },
    { ...in_(1.15, 0.95), ry: 0.2, haltung: 'liegt', t: time + 9, groesse: 0.6, fell: FELL.weiss },
  ];
  const roofZ = 0.62, roof = Math.atan2(0.95, 1.725);
  return [
    { ...in_(0.85, -0.42), ry: Math.PI, haltung: 'frisst', t: time, groesse: 1, fell: FELL.weiss },
    { ...in_(1.6, 0.5), ry: -0.7, haltung: 'liegt', t: time + 3, groesse: 1, fell: FELL.braun },
    // Eine steht immer auf dem Dach. Wie sie hinaufkommt, hat noch niemand gesehen.
    { x: ALM.x + 1.55, y: heightAt(ALM.x, ALM.z) + almDach(roofZ) - 0.02, z: ALM.z + roofZ, ry: 0.25, neigung: -roof, haltung: 'schaut', t: time + 7, groesse: 1, fell: FELL.falb },
    { ...on(74.62, -20.45), ry: 1.35, haltung: 'klettert', t: time + 1, groesse: 0.95, fell: FELL.grau },
    { ...on(64.95, -22.55), ry: -0.9, haltung: 'springt', t: time + 4, groesse: 0.6, fell: FELL.weiss },
  ];
}
